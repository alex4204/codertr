import asyncio
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID

from pydantic import SecretStr, TypeAdapter

from app.config import Settings
from app.integrations.elevenlabs.elevenlabs_sdk_errors import NotConfiguredError, TokenRequestError
from app.integrations.elevenlabs.elevenlabs_sdk_realtime import (
    CLIENT_SECRET_TTL_SECONDS,
    ElevenLabsRealtime,
    RealtimeCredential,
)
from app.repositories.voice.voice_map import CallRecord, FileReferenceRecord
from app.services.code.code import CodeService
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
from app.services.voice.voice_prompt import voice_instructions, voice_tools
from app.utils.errors import AppError
from app.utils.transaction import Transaction, TransactionFactory

CREDENTIAL_REQUEST_SECONDS = 10
FINALISATION_GRACE = timedelta(seconds=30)
RESULT_RETENTION = timedelta(minutes=5)
MAX_HIGHLIGHTS = 100
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])


def now() -> datetime:
    return datetime.now(UTC)


def already_ended() -> AppError:
    return AppError("invalid_session_state", "Review has already ended", 409)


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
        realtime: ElevenLabsRealtime,
        settings: Settings,
    ) -> None:
        self._transaction = transaction
        self._review_service = review_service
        self._code_service = code_service
        self._realtime = realtime
        self.settings = settings

    @property
    def available(self) -> bool:
        return self._realtime.ready

    async def start_call(self, review_id: UUID, owner: UUID) -> tuple[Review, RealtimeCredential]:
        """Reserve a call slot, issue a Realtime credential and hold the slot until it expires."""
        review, connect_by = await self._reserve_call_slot(review_id, owner)
        try:
            credential, connect_until = await self._request_voice_credential(review, connect_by)
        except (AppError, asyncio.CancelledError):
            # Issuance might have succeeded upstream, so the slot stays held until its limit.
            await self._mark_call_failed(review_id, owner)
            raise
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            call = await self._require_call(tx, review)
            if review.state in FINISHED_STATES:
                raise already_ended()
            call.connect_until = connect_until
            await self._set_call_deadlines(tx, call, connect_until)
        return await self._review_service.get_review(review_id, owner), credential

    async def confirm_connected(self, review_id: UUID, owner: UUID) -> Review:
        """Mark the call active once the browser has connected within the connection window."""
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            if review.state == "active":
                return review
            call = await tx.voice.find_call(review_id)
            if review.state != "connecting" or call is None or call.connect_until <= now():
                raise AppError("invalid_session_state", "Review is not awaiting connection", 409)
            call.state = "active"
        return await self._review_service.get_review(review_id, owner)

    async def end_call(self, review_id: UUID, owner: UUID, result: EndReview) -> Review:
        """Store the call's outcome. Ending a finished review again returns it unchanged."""
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            if review.state in FINISHED_STATES:
                return review
            call = await self._require_call(tx, review)
            if call.state == "active":
                call.slot_until = None
            call.state = result.outcome
            call.ended_at = now()
            call.transcript = [turn.model_dump(mode="json") for turn in result.transcript]
            call.summary = result.summary.model_dump(mode="json") if result.summary else None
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
                raise already_ended()
            if len(saved) >= MAX_HIGHLIGHTS:
                raise AppError("capacity_exceeded", "Review reference limit reached", 429)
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
            status = "available" if summary else "unavailable"
        return ReviewResults(
            review_id=review_id,
            state=review.state,
            transcript=TRANSCRIPT.validate_python(call.transcript) if call else [],
            summary=summary,
            summary_status=status,
            files_discussed=[to_file_reference(record) for record in references],
            final=finished,
            expires_at=review.expires_at,
        )

    async def _reserve_call_slot(self, review_id: UUID, owner: UUID) -> tuple[Review, datetime]:
        """Start a call on a ready review and hold a call slot until the latest connect time."""
        async with self._transaction() as tx:
            await tx.voice.lock_call_slots()
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            if review.state != "ready":
                raise AppError("session_already_started", "Review cannot be started again", 409)
            if not self._realtime.ready:
                raise AppError(
                    "integration_unavailable", "ElevenLabs Realtime is not configured", 503
                )
            if await tx.voice.count_reserved_call_slots() >= self.settings.concurrent_reviews:
                raise AppError(
                    "capacity_exceeded", "All review call slots are in use", 429, retry_after=60
                )
            started_at = now()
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
            await self._set_call_deadlines(tx, call, connect_by)
        return review, connect_by

    async def _request_voice_credential(
        self, review: Review, connect_by: datetime
    ) -> tuple[RealtimeCredential, datetime]:
        """Issue a Realtime credential and return it with the time it stops working."""
        try:
            async with asyncio.timeout(CREDENTIAL_REQUEST_SECONDS):
                credential = await self._realtime.create_client_secret(
                    voice_instructions(review), voice_tools(review)
                )
        except (NotConfiguredError, TokenRequestError, TimeoutError):
            raise AppError("connection_failed", "Could not start the voice review", 502) from None
        with suppress(ValueError, OverflowError, OSError):
            expiry = datetime.fromtimestamp(credential.expires_at, UTC)
            if now() < expiry <= connect_by:
                return credential, expiry
        raise AppError("connection_failed", "Voice service returned an invalid expiry", 502)

    async def _mark_call_failed(self, review_id: UUID, owner: UUID) -> None:
        async with self._transaction() as tx:
            review = await self._review_service.find_review(tx, review_id, owner, lock=True)
            call = await tx.voice.find_call(review_id)
            if call is not None and review.state not in FINISHED_STATES:
                call.state = "failed"
                call.ended_at = now()

    async def _require_call(self, tx: Transaction, review: Review) -> CallRecord:
        call = await tx.voice.find_call(review.id)
        if call is None:
            raise AppError("invalid_session_state", "Review has not started", 409)
        return call

    async def _set_call_deadlines(
        self, tx: Transaction, call: CallRecord, connect_by: datetime
    ) -> None:
        """Hold the slot for the longest call after `connect_by`, allow time to submit results,
        and keep the review until those results have been available a while."""
        call.slot_until = connect_by + timedelta(seconds=self.settings.review_max_duration_seconds)
        call.finalisation_until = call.slot_until + FINALISATION_GRACE
        until = call.finalisation_until + RESULT_RETENTION
        await self._review_service.extend_expiry(tx, call.review_id, until)
