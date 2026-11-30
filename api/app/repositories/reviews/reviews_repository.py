from datetime import UTC, datetime
from typing import cast
from uuid import UUID

from sqlalchemy import Select, delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import load_only

from app.repositories.reviews.reviews_map import ReviewCreation, ReviewRecord
from app.repositories.voice.voice_map import CallRecord

# A resolved review with its call, which is None until the call starts.
ReviewWithCall = tuple[ReviewRecord, CallRecord | None]


def owned_reviews(owner: UUID) -> Select[ReviewRecord, CallRecord]:
    """Resolved reviews of `owner`, each joined to its call when it has one."""
    return (
        select(ReviewRecord, CallRecord)
        .outerjoin(CallRecord, CallRecord.review_id == ReviewRecord.id)
        .where(ReviewRecord.user_id == owner, ReviewRecord.target.is_not(None))
    )


class ReviewRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def lock_creation_limits(self) -> None:
        """Serialise review creations so the capacity and rate counts stay exact.

        A transaction-level advisory lock in this app's (8080, n) namespace, so hold it only
        around that database work, never while calling a provider."""
        await self._session.execute(select(func.pg_advisory_xact_lock(8080, 1)))

    async def list_owned(self, owner: UUID) -> list[ReviewWithCall]:
        """Return the owner's unexpired reviews and calls, newest first, without results."""
        rows = await self._session.execute(
            owned_reviews(owner)
            .options(
                load_only(
                    ReviewRecord.repo,
                    ReviewRecord.target,
                    ReviewRecord.created_at,
                    ReviewRecord.expires_at,
                    raiseload=True,
                ),
                load_only(
                    CallRecord.state,
                    CallRecord.started_at,
                    CallRecord.ended_at,
                    CallRecord.finalisation_until,
                    raiseload=True,
                ),
            )
            .where(ReviewRecord.expires_at > datetime.now(UTC))
            .order_by(ReviewRecord.created_at.desc(), ReviewRecord.id.desc())
        )
        return [cast(ReviewWithCall, tuple(row)) for row in rows]

    async def find_owned(
        self, review_id: UUID, owner: UUID, *, lock: bool = False
    ) -> ReviewWithCall | None:
        """Read a resolved review and its call. `lock` holds the review row until commit."""
        statement = owned_reviews(owner).where(ReviewRecord.id == review_id)
        if lock:
            statement = statement.with_for_update(of=ReviewRecord)
        row = (await self._session.execute(statement)).one_or_none()
        return cast(ReviewWithCall, tuple(row)) if row else None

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
        """Delete expired reviews. The database deletes their calls and references with them."""
        await self._session.execute(
            delete(ReviewRecord).where(ReviewRecord.expires_at <= datetime.now(UTC))
        )

    async def delete_creations_before(self, cutoff: datetime) -> None:
        await self._session.execute(
            delete(ReviewCreation).where(ReviewCreation.created_at <= cutoff)
        )
