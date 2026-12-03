import asyncio
import math
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID

from pydantic import SecretStr, TypeAdapter

from app.config import Settings
from app.integrations.elevenlabs.elevenlabs import (
    CLIENT_SECRET_TTL_SECONDS,
    ElevenLabs,
    RealtimeCredential,
    request_failed,
)
from app.integrations.text_model.text_model import TextModel
from app.repositories.voice.voice_map import CallRecord, FileReferenceRecord, UsageRecord
from app.services.code.code import CodeService
from app.services.code.code_models import RepositoryOverview
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import (
    FINISHED_STATES,
    EndReview,
    FileReference,
    Highlight,
    Review,
    ReviewResults,
    Summary,
    SummaryStatus,
    TranscriptTurn,
)
from app.services.summaries.summary_prompt import deserves_summary
from app.services.user_settings.user_settings import UserSettingsService
from app.services.voice.voice_prompt import voice_instructions, voice_tools
from app.utils.errors import AppError
from app.utils.transaction import Transaction, TransactionFactory

CREDENTIAL_REQUEST_SECONDS = 10
# How long the repository overview may take before the call starts without it.
OVERVIEW_SECONDS = 6
FINALISATION_GRACE = timedelta(seconds=30)
MAX_HIGHLIGHTS = 100
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])


def _now() -> datetime:
    return datetime.now(UTC)


def _already_ended() -> AppError:
    return AppError("review_ended", "Review has already ended", 409)


def to_file_reference(record: FileReferenceRecord) -> FileReference:
    return FileReference.model_validate(record, from_attributes=True)


class VoiceService:
    """A review's voice call: starting, connecting and ending it, its highlights and results."""

    def __init__(
        self,
        *,
        transaction: TransactionFactory,
        review_service: ReviewService,
        code_service: CodeService,
        user_settings: UserSettingsService,
        elevenlabs: ElevenLabs,
        text_model: TextModel,
        settings: Settings,
    ) -> None:
        self._transaction = transaction
        self._review_service = review_service
        self._code_service = code_service
        self._user_settings = user_settings
        self._elevenlabs = elevenlabs
        self._text_model = text_model
        self.settings = settings

    @property
    def available(self) -> bool:
        return self._elevenlabs.ready

    async def start_call(
        self, review_id: UUID, owner: UUID, *, token: SecretStr
    ) -> tuple[Review, RealtimeCredential]:
        """Reserve a call slot, issue a Realtime credential and hold the slot until it expires.

        The repository overview is read first, since the slot's deadlines start when it is
        reserved."""
        overview = await self._read_overview(review_id, owner, token=token)
        review, connect_by, voice = await self._reserve_call_slot(review_id, owner)
        try:
            credential, connect_until = await self._request_voice_credential(
                review, connect_by, voice, overview
            )
        except (AppError, asyncio.CancelledError):
            # Issuance might have succeeded upstream, so the slot stays held until its limit.
            await self._mark_call_failed(review_id, owner)
            raise
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            call = await self._require_call(tx, review)
            if review.state in FINISHED_STATES:
                raise _already_ended()
            call.connect_until = connect_until
            self._set_call_deadlines(call, connect_until)
        return await self._review_service.get_review(review_id, owner), credential

    async def confirm_connected(self, review_id: UUID, owner: UUID) -> Review:
        """Mark the call active once the browser has connected within the connection window."""
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            if review.state == "active":
                return review
            if review.state in FINISHED_STATES:
                raise _already_ended()
            call = await self._require_call(tx, review)
            if call.connect_until <= _now():
                raise AppError(
                    "connection_window_closed", "The call was not connected in time", 409
                )
            call.state = "active"
        return await self._review_service.get_review(review_id, owner)

    async def end_call(self, review_id: UUID, owner: UUID, result: EndReview) -> Review:
        """Store the call's outcome. Ending a finished review again returns it unchanged.

        A completed call with enough speech is left with a pending summary, which
        `SummaryService.write_summary` writes. The browser's `summary` is ignored."""
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            if review.state in FINISHED_STATES:
                return review
            call = await self._require_call(tx, review)
            if call.state == "active":
                call.slot_until = None
            call.state = result.outcome
            call.ended_at = _now()
            await self._charge_actual_time(tx, call)
            call.transcript = [turn.model_dump(mode="json") for turn in result.transcript]
            summarise = self._text_model.ready and deserves_summary(result)
            call.summary_status = "pending" if summarise else "unavailable"
        return await self._review_service.get_review(review_id, owner)

    async def save_highlight(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        """Record code the viewer highlighted, once it is checked against the pinned file."""
        reference = await self._code_service.link_lines(review_id, owner, highlight, token=token)
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            saved = await tx.voice.list_references(review_id)
            if reference in (to_file_reference(record) for record in saved):
                return reference
            if review.state in FINISHED_STATES:
                raise _already_ended()
            if len(saved) >= MAX_HIGHLIGHTS:
                raise AppError("highlight_limit_reached", "Review highlight limit reached", 409)
            tx.voice.add_reference(
                FileReferenceRecord(
                    review_id=review_id, position=len(saved), **reference.model_dump()
                )
            )
        return reference

    async def get_results(self, review_id: UUID, owner: UUID) -> ReviewResults:
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner)
            call = await tx.voice.find_call(review_id)
            references = await tx.voice.list_references(review_id)
        finished = review.state in FINISHED_STATES
        summary = Summary.model_validate(call.summary) if call and call.summary else None
        status: SummaryStatus = "pending"
        if finished:
            # A call that ended without `end`, such as a closed tab, never gets a status.
            status = (call.summary_status if call else None) or "unavailable"
        return ReviewResults(
            review_id=review_id,
            state=review.state,
            transcript=TRANSCRIPT.validate_python(call.transcript) if call else [],
            summary=summary,
            summary_status=status,
            files_discussed=[to_file_reference(record) for record in references],
            final=finished and status != "pending",
        )

    async def _reserve_call_slot(
        self, review_id: UUID, owner: UUID
    ) -> tuple[Review, datetime, str]:
        """Start a call on a ready review and hold a call slot until the latest connect time.

        Returns the review, that connect time and the owner's chosen voice for the call."""
        async with self._transaction() as tx:
            await tx.voice.lock_call_slots()
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            if review.state != "ready":
                raise AppError("review_already_started", "Review cannot be started again", 409)
            if not self._elevenlabs.ready:
                raise AppError(
                    "integration_unavailable", "ElevenLabs Realtime is not configured", 503
                )
            if await tx.voice.count_reserved_call_slots() >= self.settings.concurrent_reviews:
                raise AppError(
                    "capacity_exceeded", "All review call slots are in use", 429, retry_after=60
                )
            started_at = _now()
            await self._check_daily_budget(tx, started_at)
            connect_by = started_at + timedelta(
                seconds=CREDENTIAL_REQUEST_SECONDS + CLIENT_SECRET_TTL_SECONDS
            )
            call = CallRecord(
                review_id=review_id,
                state="connecting",
                started_at=started_at,
                connect_until=connect_by,
            )
            tx.voice.add_call(call)
            # Charge the longest possible call now; ending the call refunds unused time.
            tx.voice.add_usage(
                UsageRecord(
                    review_id=review_id,
                    started_at=started_at,
                    seconds=self.settings.review_max_duration_seconds,
                )
            )
            self._set_call_deadlines(call, connect_by)
            voice = await self._user_settings.find_voice(tx, owner)
        return review, connect_by, voice

    async def _check_daily_budget(self, tx: Transaction, now: datetime) -> None:
        """Refuse a call that could take today's ElevenLabs time past the daily budget.

        Runs under the call slot lock, so overlapping starts cannot both pass it."""
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        used = await tx.voice.used_seconds_since(today)
        if (
            used + self.settings.review_max_duration_seconds
            > self.settings.daily_voice_minutes * 60
        ):
            tomorrow = today + timedelta(days=1)
            raise AppError(
                "daily_budget_reached",
                "Voice reviews are used up for today",
                429,
                retry_after=math.ceil((tomorrow - now).total_seconds()),
            )

    async def _charge_actual_time(self, tx: Transaction, call: CallRecord) -> None:
        """Lower the call's charge to the time it actually ran, never above what was charged."""
        usage = await tx.voice.find_usage(call.review_id)
        if usage is not None and call.ended_at is not None:
            ran = math.ceil((call.ended_at - call.started_at).total_seconds())
            usage.seconds = min(usage.seconds, ran)

    async def _read_overview(
        self, review_id: UUID, owner: UUID, *, token: SecretStr
    ) -> RepositoryOverview | None:
        """The repository overview for the reviewer, or None if GitHub is too slow to wait for."""
        try:
            async with asyncio.timeout(OVERVIEW_SECONDS):
                return await self._code_service.overview(review_id, owner, token=token)
        except TimeoutError:
            return None

    async def _request_voice_credential(
        self,
        review: Review,
        connect_by: datetime,
        voice: str,
        overview: RepositoryOverview | None,
    ) -> tuple[RealtimeCredential, datetime]:
        """Issue a Realtime credential and return it with the time it stops working."""
        try:
            async with asyncio.timeout(CREDENTIAL_REQUEST_SECONDS):
                credential = await self._elevenlabs.create_client_secret(
                    voice_instructions(review, overview), voice_tools(review), voice=voice
                )
        except TimeoutError:
            raise request_failed() from None
        with suppress(ValueError, OverflowError, OSError):
            expiry = datetime.fromtimestamp(credential.expires_at, UTC)
            if _now() < expiry <= connect_by:
                return credential, expiry
        raise request_failed()

    async def _mark_call_failed(self, review_id: UUID, owner: UUID) -> None:
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            call = await tx.voice.find_call(review_id)
            if call is not None and review.state not in FINISHED_STATES:
                call.state = "failed"
                call.ended_at = _now()
                # The browser never received a credential, so no ElevenLabs time was used.
                usage = await tx.voice.find_usage(review_id)
                if usage is not None:
                    usage.seconds = 0

    async def _require_call(self, tx: Transaction, review: Review) -> CallRecord:
        call = await tx.voice.find_call(review.id)
        if call is None:
            raise AppError("review_not_started", "Review has not started", 409)
        return call

    def _set_call_deadlines(self, call: CallRecord, connect_by: datetime) -> None:
        """Hold the slot for the longest call after `connect_by`, then time to submit results."""
        call.slot_until = connect_by + timedelta(seconds=self.settings.review_max_duration_seconds)
        call.finalisation_until = call.slot_until + FINALISATION_GRACE
