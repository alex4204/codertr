from typing import cast
from uuid import UUID

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import load_only

from app.repositories import locks
from app.repositories.reviews.reviews_map import ReviewRecord
from app.repositories.voice.voice_map import CallRecord

# A review with its call, which is None until the call starts.
ReviewWithCall = tuple[ReviewRecord, CallRecord | None]


def _owned_reviews(owner: UUID) -> Select[ReviewRecord, CallRecord]:
    """Reviews of `owner`, each joined to its call when it has one."""
    return (
        select(ReviewRecord, CallRecord)
        .outerjoin(CallRecord, CallRecord.review_id == ReviewRecord.id)
        .where(ReviewRecord.user_id == owner)
    )


class ReviewRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_owned(self, owner: UUID, *, limit: int, offset: int) -> list[ReviewWithCall]:
        """Return a page of the owner's reviews and calls, newest first, without results."""
        rows = await self._session.execute(
            _owned_reviews(owner)
            .options(
                load_only(
                    ReviewRecord.repo,
                    ReviewRecord.target,
                    ReviewRecord.created_at,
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
            .order_by(ReviewRecord.created_at.desc(), ReviewRecord.id.desc())
            .limit(limit)
            .offset(offset)
        )
        return [cast(ReviewWithCall, tuple(row)) for row in rows]

    async def find_owned(
        self, review_id: UUID, owner: UUID, *, lock: bool = False
    ) -> ReviewWithCall | None:
        """Read a review and its call. `lock` holds the review row until commit."""
        statement = _owned_reviews(owner).where(ReviewRecord.id == review_id)
        if lock:
            statement = statement.with_for_update(of=ReviewRecord)
        row = (await self._session.execute(statement)).one_or_none()
        return cast(ReviewWithCall, tuple(row)) if row else None

    async def lock_owner(self, owner: UUID) -> None:
        """Serialise this owner's review creations until the transaction ends, so their count
        stays exact. Owners whose IDs hash alike share the lock, which only makes them wait."""
        await self._session.execute(
            select(func.pg_advisory_xact_lock(locks.REVIEW_CREATION, func.hashtext(str(owner))))
        )

    async def count_owned(self, owner: UUID) -> int:
        count = await self._session.scalar(
            select(func.count()).select_from(ReviewRecord).where(ReviewRecord.user_id == owner)
        )
        return count or 0

    def add(self, review: ReviewRecord) -> None:
        self._session.add(review)

    async def delete(self, review: ReviewRecord) -> None:
        await self._session.delete(review)
