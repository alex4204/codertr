from collections.abc import AsyncGenerator, Sequence
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import load_only

from app.database import Database, Transaction
from app.repositories.reviews.reviews_map import ReviewCreation, ReviewRecord


class ReviewRepository:
    def __init__(self, database: Database) -> None:
        self._database = database

    @asynccontextmanager
    async def transaction(self) -> AsyncGenerator[Transaction, None]:
        async with self._database.transaction() as db:
            yield db

    async def lock_capacity_checks(self, db: Transaction) -> None:
        """Serialise capacity and rate checks across workers until the transaction ends."""
        # Dedicated two-integer namespace, separate from auth's single-key locks.
        # Hold it only during database work, never while calling a provider.
        await db.execute(select(func.pg_advisory_xact_lock(8080, 1)))

    async def interrupt_overdue_calls(
        self, db: Transaction, now: datetime, owner: UUID | None = None
    ) -> None:
        """Mark calls past their finalisation deadline as interrupted, for one owner or all."""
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
        await db.execute(statement)

    async def list_owner_reviews(
        self, db: Transaction, owner: UUID, now: datetime
    ) -> Sequence[ReviewRecord]:
        """Return the owner's resolved, unexpired reviews, newest first, without results."""
        records = await db.scalars(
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
                ReviewRecord.expires_at > now,
            )
            .order_by(ReviewRecord.created_at.desc(), ReviewRecord.id.desc())
        )
        return records.all()

    async def find_owned_review(
        self, db: Transaction, review_id: UUID, owner: UUID
    ) -> ReviewRecord | None:
        """Read a resolved review without locking it."""
        return await db.scalar(
            select(ReviewRecord).where(
                ReviewRecord.id == review_id,
                ReviewRecord.user_id == owner,
                ReviewRecord.state != "creating",
            )
        )

    async def lock_owned_review(
        self, db: Transaction, review_id: UUID, owner: UUID
    ) -> ReviewRecord | None:
        """Read a resolved review and lock its row for an update."""
        return await db.scalar(
            select(ReviewRecord)
            .where(
                ReviewRecord.id == review_id,
                ReviewRecord.user_id == owner,
                ReviewRecord.state != "creating",
            )
            .with_for_update()
        )

    async def lock_review(self, db: Transaction, review_id: UUID) -> ReviewRecord | None:
        """Lock any review by ID, including one still being created."""
        return await db.get(ReviewRecord, review_id, with_for_update=True)

    async def lock_review_by_idempotency_key(
        self, db: Transaction, owner: UUID, key: UUID
    ) -> ReviewRecord | None:
        return await db.scalar(
            select(ReviewRecord)
            .where(ReviewRecord.user_id == owner, ReviewRecord.idempotency_key == key)
            .with_for_update()
        )

    async def count_unexpired_reviews(self, db: Transaction, now: datetime) -> int:
        count = await db.scalar(
            select(func.count()).select_from(ReviewRecord).where(ReviewRecord.expires_at > now)
        )
        return count or 0

    async def count_reserved_call_slots(self, db: Transaction, now: datetime) -> int:
        count = await db.scalar(
            select(func.count()).select_from(ReviewRecord).where(ReviewRecord.slot_until > now)
        )
        return count or 0

    async def count_creations_since(
        self, db: Transaction, owner: UUID, since: datetime
    ) -> tuple[int, int]:
        """Return (all users, this owner) review creations after `since`."""
        total, own = (
            await db.execute(
                select(func.count(), func.count().filter(ReviewCreation.user_id == owner)).where(
                    ReviewCreation.created_at > since
                )
            )
        ).one()
        return total, own

    def add_creating_review(
        self,
        db: Transaction,
        *,
        owner: UUID,
        key: UUID,
        request: dict[str, Any],
        created_at: datetime,
        expires_at: datetime,
    ) -> ReviewRecord:
        """Add a placeholder review and count it as a creation for rate limits."""
        review = ReviewRecord(
            id=uuid4(),
            user_id=owner,
            idempotency_key=key,
            request=request,
            state="creating",
            created_at=created_at,
            expires_at=expires_at,
        )
        db.add_all([review, ReviewCreation(id=review.id, user_id=owner, created_at=created_at)])
        return review

    async def delete_review(self, db: Transaction, review: ReviewRecord) -> None:
        await db.delete(review)
        # Flush so a replacement with the same idempotency key can be added in this transaction.
        await db.flush()

    async def delete_expired_reviews(self, db: Transaction, now: datetime) -> None:
        await db.execute(delete(ReviewRecord).where(ReviewRecord.expires_at <= now))

    async def delete_creations_before(self, db: Transaction, cutoff: datetime) -> None:
        await db.execute(delete(ReviewCreation).where(ReviewCreation.created_at <= cutoff))
