from collections.abc import Sequence
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories import locks
from app.repositories.reviews.reviews_map import ReviewRecord
from app.repositories.voice.voice_map import CallRecord, FileReferenceRecord, UsageRecord


class VoiceRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def lock_call_slots(self) -> None:
        """Serialise call starts until the transaction ends, so concurrent calls never exceed
        the slot limit or the daily budget. Hold it only around database work, never while
        calling a provider."""
        await self._session.execute(select(func.pg_advisory_xact_lock(locks.CALL_SLOTS, 0)))

    async def count_reserved_call_slots(self) -> int:
        count = await self._session.scalar(
            select(func.count())
            .select_from(CallRecord)
            .where(CallRecord.slot_until > datetime.now(UTC))
        )
        return count or 0

    async def used_seconds_since(self, since: datetime) -> int:
        used = await self._session.scalar(
            select(func.sum(UsageRecord.seconds)).where(UsageRecord.started_at >= since)
        )
        return used or 0

    async def find_usage(self, review_id: UUID) -> UsageRecord | None:
        return await self._session.get(UsageRecord, review_id)

    def add_usage(self, usage: UsageRecord) -> None:
        self._session.add(usage)

    async def find_call(self, review_id: UUID) -> CallRecord | None:
        return await self._session.get(CallRecord, review_id)

    def add_call(self, call: CallRecord) -> None:
        self._session.add(call)

    async def claim_summary(self, review_id: UUID, until: datetime) -> CallRecord | None:
        """Claim the review's pending summary until `until`, in one statement so two workers
        cannot both claim it. None when it is not pending or another claim has not lapsed."""
        now = datetime.now(UTC)
        return await self._session.scalar(
            update(CallRecord)
            .where(
                CallRecord.review_id == review_id,
                CallRecord.summary_status == "pending",
                or_(
                    CallRecord.summary_claimed_until.is_(None),
                    CallRecord.summary_claimed_until <= now,
                ),
            )
            .values(summary_claimed_until=until)
            .returning(CallRecord),
            execution_options={"populate_existing": True},
        )

    async def list_pending_summaries(self) -> list[tuple[UUID, UUID]]:
        """Reviews whose summary is still to be written, with their owners."""
        rows = await self._session.execute(
            select(CallRecord.review_id, ReviewRecord.user_id)
            .join(ReviewRecord, ReviewRecord.id == CallRecord.review_id)
            .where(CallRecord.summary_status == "pending")
        )
        return [(review_id, owner) for review_id, owner in rows]

    async def list_references(self, review_id: UUID) -> Sequence[FileReferenceRecord]:
        """Return the review's references in the order they were shown."""
        references = await self._session.scalars(
            select(FileReferenceRecord)
            .where(FileReferenceRecord.review_id == review_id)
            .order_by(FileReferenceRecord.position)
        )
        return references.all()

    def add_reference(self, reference: FileReferenceRecord) -> None:
        self._session.add(reference)
