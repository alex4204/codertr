import asyncio
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID

from pydantic import SecretStr

from app.config import Settings
from app.integrations.elevenlabs.elevenlabs_sdk_errors import NotConfiguredError, TokenRequestError
from app.integrations.elevenlabs.elevenlabs_sdk_realtime import (
    CLIENT_SECRET_TTL_SECONDS,
    ElevenLabsRealtime,
    RealtimeCredential,
)
from app.integrations.github.github import GitHub
from app.repositories.reviews.reviews_map import ReviewRecord
from app.services.reviews.review_records import (
    get_pinned_file_location,
    is_finished,
    now,
    to_review,
)
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import EndReview, FileReference, Highlight, Review
from app.services.voice.voice_prompt import voice_instructions, voice_tools
from app.utils.errors import AppError
from app.utils.transaction import TransactionFactory

CREDENTIAL_REQUEST_SECONDS = 10
FINALISATION_GRACE = timedelta(seconds=30)
RESULT_RETENTION = timedelta(minutes=5)
MAX_HIGHLIGHTS = 100


def already_ended() -> AppError:
    return AppError("invalid_session_state", "Review has already ended", 409)


def line_count(content: str) -> int:
    return content.count("\n") + int(bool(content) and not content.endswith("\n"))


class VoiceService:
    """The voice call on a review: starting it, connecting, ending it and its highlights."""

    def __init__(
        self,
        *,
        transaction: TransactionFactory,
        review_service: ReviewService,
        github: GitHub,
        realtime: ElevenLabsRealtime,
        settings: Settings,
    ) -> None:
        self._transaction = transaction
        self._review_service = review_service
        self._github = github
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
            record = await self._review_service.lock_record(tx, review_id, owner)
            if is_finished(record):
                raise already_ended()
            record.connect_until = connect_until
            self._set_call_deadlines(record, connect_until)
            return to_review(record), credential

    async def confirm_connected(self, review_id: UUID, owner: UUID) -> Review:
        """Mark the call active once the browser has connected within the connection window."""
        async with self._transaction() as tx:
            record = await self._review_service.lock_record(tx, review_id, owner)
            if record.state == "active":
                return to_review(record)
            if (
                record.state != "connecting"
                or record.connect_until is None
                or record.connect_until <= now()
            ):
                raise AppError("invalid_session_state", "Review is not awaiting connection", 409)
            record.state = "active"
            return to_review(record)

    async def end_call(self, review_id: UUID, owner: UUID, result: EndReview) -> Review:
        """Store the call's outcome. Ending a finished review again returns it unchanged."""
        async with self._transaction() as tx:
            record = await self._review_service.lock_record(tx, review_id, owner)
            if is_finished(record):
                return to_review(record)
            if record.state not in {"connecting", "active"}:
                raise AppError("invalid_session_state", "Review has not started", 409)
            if record.state == "active":
                record.slot_until = None
            record.state = result.outcome
            record.ended_at = now()
            record.transcript = [turn.model_dump(mode="json") for turn in result.transcript]
            record.summary = result.summary.model_dump(mode="json") if result.summary else None
            return to_review(record)

    async def save_highlight(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        """Record code the viewer highlighted, checked against the pinned file."""
        record = await self._review_service.get_record(review_id, owner)
        revision, path = get_pinned_file_location(record, highlight.path, highlight.side)
        file = await self._github.file(revision, path, token=token)
        start, end = highlight.start_line, highlight.end_line
        if start > end or end > line_count(file.content):
            raise AppError("invalid_line_range", "Line range is outside the displayed file", 422)
        anchor = f"#L{start}" if start == end else f"#L{start}-L{end}"
        reference = FileReference(
            path=file.path,
            side=highlight.side,
            start_line=start,
            end_line=end,
            commit_sha=revision.commit_sha,
            html_url=file.html_url + anchor,
        )
        payload = reference.model_dump(mode="json")
        async with self._transaction() as tx:
            record = await self._review_service.lock_record(tx, review_id, owner)
            if payload in record.references:
                return reference
            if is_finished(record):
                raise already_ended()
            if len(record.references) >= MAX_HIGHLIGHTS:
                raise AppError("capacity_exceeded", "Review reference limit reached", 429)
            record.references = [*record.references, payload]
        return reference

    async def _reserve_call_slot(self, review_id: UUID, owner: UUID) -> tuple[Review, datetime]:
        """Move a ready review to connecting and hold a call slot until the latest connect time."""
        async with self._transaction() as tx:
            await tx.reviews.lock_call_slots()
            record = await self._review_service.lock_record(tx, review_id, owner)
            if record.state != "ready":
                raise AppError("session_already_started", "Review cannot be started again", 409)
            if not self._realtime.ready:
                raise AppError(
                    "integration_unavailable", "ElevenLabs Realtime is not configured", 503
                )
            if await tx.reviews.count_reserved_call_slots() >= self.settings.concurrent_reviews:
                raise AppError(
                    "capacity_exceeded", "All review call slots are in use", 429, retry_after=60
                )
            record.state = "connecting"
            record.started_at = now()
            connect_by = record.started_at + timedelta(
                seconds=CREDENTIAL_REQUEST_SECONDS + CLIENT_SECRET_TTL_SECONDS
            )
            self._set_call_deadlines(record, connect_by)
            return to_review(record), connect_by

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
            record = await self._review_service.lock_record(tx, review_id, owner)
            if not is_finished(record):
                record.state = "failed"
                record.ended_at = now()

    def _set_call_deadlines(self, record: ReviewRecord, connect_by: datetime) -> None:
        """Hold the slot for the longest call after `connect_by`, allow time to submit
        results, and keep the review until those results have been available a while."""
        slot_until = connect_by + timedelta(seconds=self.settings.review_max_duration_seconds)
        record.slot_until = slot_until
        record.finalisation_until = slot_until + FINALISATION_GRACE
        record.expires_at = max(
            record.expires_at, slot_until + FINALISATION_GRACE + RESULT_RETENTION
        )
