from collections.abc import AsyncGenerator, Sequence
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import load_only

from app.config import Settings
from app.database import Database
from app.services.auth.auth_errors import AuthError
from app.services.reviews.reviews_models import CreateReview, ReviewError
from app.services.reviews.reviews_records import ReviewCreation, ReviewRecord

CREATION_LEASE_SECONDS = 30


class ReviewStore:
    def __init__(self, database: Database) -> None:
        self.database = database

    @asynccontextmanager
    async def transaction(self) -> AsyncGenerator[AsyncSession, None]:
        try:
            async with self.database.transaction() as db:
                yield db
        except AuthError:
            raise ReviewError(
                "review_storage_unavailable", "Review storage is temporarily unavailable", 503
            ) from None

    @staticmethod
    async def lock_admission(db: AsyncSession) -> None:
        # Dedicated two-integer namespace, separate from auth's single-key locks.
        # Hold it only during database work, never while calling a provider.
        await db.execute(select(func.pg_advisory_xact_lock(8080, 1)))

    async def list_for_owner(self, owner: UUID, now: datetime) -> Sequence[ReviewRecord]:
        async with self.transaction() as db:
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

    async def reserve_creation(
        self, user_id: UUID, key: UUID, request: CreateReview, settings: Settings
    ) -> tuple[ReviewRecord, bool]:
        payload = request.model_dump(mode="json")
        async with self.transaction() as db:
            await self.lock_admission(db)
            existing = await db.scalar(
                select(ReviewRecord)
                .where(ReviewRecord.user_id == user_id, ReviewRecord.idempotency_key == key)
                .with_for_update()
            )
            now = datetime.now(UTC)
            if existing is not None:
                if existing.expires_at > now:
                    if existing.request != payload:
                        raise ReviewError(
                            "idempotency_conflict",
                            "This key was used for a different review target",
                            409,
                        )
                    self.expire_call(existing, now)
                    return existing, False
                await db.delete(existing)
                await db.flush()

            count = await db.scalar(
                select(func.count()).select_from(ReviewRecord).where(ReviewRecord.expires_at > now)
            )
            if count is not None and count >= settings.session_capacity:
                raise ReviewError("capacity_exceeded", "Review capacity reached", 429, 60)
            window_start = now - timedelta(minutes=1)
            total, own = (
                await db.execute(
                    select(
                        func.count(),
                        func.count().filter(ReviewCreation.user_id == user_id),
                    ).where(ReviewCreation.created_at > window_start)
                )
            ).one()
            if (
                total >= settings.creations_per_minute
                or own >= settings.creations_per_owner_per_minute
            ):
                raise ReviewError("rate_limited", "Too many review requests", 429, 60)
            session = ReviewRecord(
                id=uuid4(),
                user_id=user_id,
                idempotency_key=key,
                request=payload,
                state="creating",
                created_at=now,
                expires_at=now + timedelta(seconds=CREATION_LEASE_SECONDS),
            )
            db.add_all([session, ReviewCreation(id=session.id, user_id=user_id, created_at=now)])
            return session, True

    @staticmethod
    def expire_call(session: ReviewRecord, now: datetime) -> None:
        if (
            session.state in {"connecting", "active"}
            and session.finalisation_until is not None
            and session.finalisation_until <= now
        ):
            session.state = "interrupted"
            session.ended_at = now

    @asynccontextmanager
    async def owned(
        self, review_id: UUID, owner: UUID, *, admit: bool = False
    ) -> AsyncGenerator[tuple[AsyncSession, ReviewRecord], None]:
        async with self.transaction() as db:
            if admit:
                await self.lock_admission(db)
            session = await db.scalar(
                select(ReviewRecord)
                .where(
                    ReviewRecord.id == review_id,
                    ReviewRecord.user_id == owner,
                    ReviewRecord.state != "creating",
                )
                .with_for_update()
            )
            if session is None:
                raise ReviewError("review_not_found", "Review not found", 404)
            now = datetime.now(UTC)
            if session.expires_at <= now:
                raise ReviewError("session_expired", "Review session has expired", 410)
            self.expire_call(session, now)
            yield db, session

    async def cleanup(self, now: datetime) -> None:
        async with self.transaction() as db:
            await self.lock_admission(db)
            await db.execute(delete(ReviewRecord).where(ReviewRecord.expires_at <= now))
            await db.execute(
                update(ReviewRecord)
                .where(
                    ReviewRecord.state.in_(("connecting", "active")),
                    ReviewRecord.finalisation_until <= now,
                )
                .values(state="interrupted", ended_at=now)
            )
            await db.execute(
                delete(ReviewCreation).where(
                    ReviewCreation.created_at <= now - timedelta(minutes=1)
                )
            )
