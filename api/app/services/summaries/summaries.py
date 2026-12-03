import asyncio
import logging
from uuid import UUID

from app.integrations.text_model.text_model import TextModel
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import Summary
from app.services.summaries.summary_prompt import SUMMARY_INSTRUCTIONS, summary_prompt
from app.services.voice.voice import TRANSCRIPT, to_file_reference
from app.utils.errors import AppError
from app.utils.transaction import TransactionFactory

logger = logging.getLogger(__name__)

# Each attempt's time limit, and how many attempts before the summary is marked unavailable.
SUMMARY_SECONDS = 60
SUMMARY_ATTEMPTS = 2


class SummaryService:
    """Writes a completed review's summary from its saved transcript, after the call ends.

    `VoiceService.end_call` marks which reviews get one by setting their status to pending."""

    def __init__(
        self,
        *,
        transaction: TransactionFactory,
        review_service: ReviewService,
        text_model: TextModel,
    ) -> None:
        self._transaction = transaction
        self._review_service = review_service
        self._text_model = text_model
        # Reviews whose summary this process is writing, so a repeat request never doubles one.
        self._writing: set[UUID] = set()

    async def write_summary(self, review_id: UUID, owner: UUID) -> None:
        """Write the review's summary if it is pending, then settle its status."""
        if review_id in self._writing:
            return
        self._writing.add(review_id)
        try:
            await self._write(review_id, owner)
        finally:
            self._writing.discard(review_id)

    async def resume_pending(self) -> None:
        """Write the summaries left pending when the API last stopped."""
        async with self._transaction() as tx:
            pending = await tx.voice.list_pending_summaries()
        for review_id, owner in pending:
            await self.write_summary(review_id, owner)

    async def _write(self, review_id: UUID, owner: UUID) -> None:
        async with self._transaction() as tx:
            call = await tx.voice.find_call(review_id)
            if call is None or call.summary_status != "pending":
                return
            try:
                review = await self._review_service.find_review(tx, review_id, owner)
            except AppError:
                return
            references = await tx.voice.list_references(review_id)
            transcript = TRANSCRIPT.validate_python(call.transcript)
        prompt = summary_prompt(review, transcript, [to_file_reference(r) for r in references])
        summary = await self._generate(review_id, prompt)
        async with self._transaction() as tx:
            # The review may have been deleted while the summary was written.
            call = await tx.voice.find_call(review_id)
            if call is None or call.summary_status != "pending":
                return
            call.summary = summary.model_dump(mode="json") if summary else None
            call.summary_status = "available" if summary else "unavailable"

    async def _generate(self, review_id: UUID, prompt: str) -> Summary | None:
        for attempt in range(1, SUMMARY_ATTEMPTS + 1):
            try:
                async with asyncio.timeout(SUMMARY_SECONDS):
                    return await self._text_model.write(
                        Summary, instructions=SUMMARY_INSTRUCTIONS, prompt=prompt
                    )
            except Exception as exc:
                # Any provider, timeout or output failure. Never log the transcript.
                logger.warning(
                    "Summary attempt failed review_id=%s attempt=%d error=%s",
                    review_id,
                    attempt,
                    type(exc).__name__,
                )
        return None
