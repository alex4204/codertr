from collections.abc import Sequence
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import load_only

from app.repositories.reviews.reviews_map import ReviewCreation, ReviewRecord


class ReviewRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    # Advisory locks in a dedicated two-integer namespace (8080, n), held until the
    # transaction ends. Each makes one count-then-insert atomic across workers, so hold
    # them only around that database work, never while calling a provider.

    async def lock_creation_limits(self) -> None:
        """Serialise review creations so the capacity and rate counts stay exact."""
        await self._session.execute(select(func.pg_advisory_xact_lock(8080, 1)))

    async def lock_call_slots(self) -> None:
        """Serialise call starts so concurrent calls never exceed the slot limit."""
        await self._session.execute(select(func.pg_advisory_xact_lock(8080, 2)))

    async def interrupt_overdue_calls(self, owner: UUID | None = None) -> None:
        """Mark calls past their finalisation deadline as interrupted, for one owner or all."""
        now = datetime.now(UTC)
        statement = (
            update(ReviewRecord)
            .where(
                ReviewRecord.state.in_(("connecting", "active")),
                ReviewRecord.finalisation_until <= now,
            )
            .values(state="interrupted", ended_at=now)
        )
        if owner is not None:
            statement = statement.where(ReviewRecord.user_id == owner)
        await self._session.execute(statement)

    async def list_owned(self, owner: UUID) -> Sequence[ReviewRecord]:
        """Return the owner's resolved, unexpired reviews, newest first, without results."""
        reviews = await self._session.scalars(
            select(ReviewRecord)
            .options(
                load_only(
                    ReviewRecord.repo,
                    ReviewRecord.target,
                    ReviewRecord.state,
                    ReviewRecord.created_at,
                    ReviewRecord.expires_at,
                    ReviewRecord.started_at,
                    ReviewRecord.ended_at,
                    ReviewRecord.finalisation_until,
                    raiseload=True,
                )
            )
            .where(
                ReviewRecord.user_id == owner,
                ReviewRecord.state != "creating",
                ReviewRecord.expires_at > datetime.now(UTC),
            )
            .order_by(ReviewRecord.created_at.desc(), ReviewRecord.id.desc())
        )
        return reviews.all()

    async def find_owned(self, review_id: UUID, owner: UUID) -> ReviewRecord | None:
        """Read a resolved review without locking it."""
        return await self._session.scalar(
            select(ReviewRecord).where(
                ReviewRecord.id == review_id,
                ReviewRecord.user_id == owner,
                ReviewRecord.state != "creating",
            )
        )

    async def lock_owned(self, review_id: UUID, owner: UUID) -> ReviewRecord | None:
        """Read a resolved review and lock its row until the transaction ends."""
        return await self._session.scalar(
            select(ReviewRecord)
            .where(
                ReviewRecord.id == review_id,
                ReviewRecord.user_id == owner,
                ReviewRecord.state != "creating",
            )
            .with_for_update()
        )

    async def lock(self, review_id: UUID) -> ReviewRecord | None:
        """Lock any review by ID, including one still being created."""
        return await self._session.get(ReviewRecord, review_id, with_for_update=True)

    async def lock_by_idempotency_key(self, owner: UUID, key: UUID) -> ReviewRecord | None:
        return await self._session.scalar(
            select(ReviewRecord)
            .where(ReviewRecord.user_id == owner, ReviewRecord.idempotency_key == key)
            .with_for_update()
        )

    async def count_unexpired(self) -> int:
        count = await self._session.scalar(
            select(func.count())
            .select_from(ReviewRecord)
            .where(ReviewRecord.expires_at > datetime.now(UTC))
        )
        return count or 0

    async def count_reserved_call_slots(self) -> int:
        count = await self._session.scalar(
            select(func.count())
            .select_from(ReviewRecord)
            .where(ReviewRecord.slot_until > datetime.now(UTC))
        )
        return count or 0

    async def count_creations_since(self, owner: UUID, since: datetime) -> tuple[int, int]:
        """Return how many reviews were created after `since`, by everyone and by `owner`."""
        everyone, own = (
            await self._session.execute(
                select(func.count(), func.count().filter(ReviewCreation.user_id == owner)).where(
                    ReviewCreation.created_at > since
                )
            )
        ).one()
        return everyone, own

    def add_creating(self, review: ReviewRecord) -> None:
        """Add a placeholder review and count it as a creation for rate limits."""
        creation = ReviewCreation(
            id=review.id, user_id=review.user_id, created_at=review.created_at
        )
        self._session.add_all([review, creation])

    async def delete(self, review: ReviewRecord) -> None:
        await self._session.delete(review)
        # Flush so a replacement with the same idempotency key can be added in this transaction.
        await self._session.flush()

    async def delete_expired(self) -> None:
        await self._session.execute(
            delete(ReviewRecord).where(ReviewRecord.expires_at <= datetime.now(UTC))
        )

    async def delete_creations_before(self, cutoff: datetime) -> None:
        await self._session.execute(
            delete(ReviewCreation).where(ReviewCreation.created_at <= cutoff)
        )
