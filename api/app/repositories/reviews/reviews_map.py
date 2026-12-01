from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class ReviewRecord(Base):
    """A review: who owns it and its pinned target. It stays until its owner deletes it."""

    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_reviews_reviews_owner_key"),
        # A review is a placeholder until its target resolves, then has both repo and target.
        CheckConstraint("(repo IS NULL) = (target IS NULL)", name="ck_reviews_reviews_resolved"),
        # Only a placeholder has a lease, after which another request may replace it.
        CheckConstraint(
            "(target IS NULL) = (creating_until IS NOT NULL)", name="ck_reviews_reviews_lease"
        ),
        {"schema": "reviews"},
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("auth.users.id", ondelete="CASCADE"))
    idempotency_key: Mapped[UUID]
    request: Mapped[dict[str, Any]] = mapped_column(JSONB)
    repo: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    target: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    comparison: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    creating_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)


class ReviewCreation(Base):
    __tablename__ = "creation_attempts"
    __table_args__ = (
        Index("ix_reviews_creation_attempts_owner_time", "user_id", "created_at"),
        {"schema": "reviews"},
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("auth.users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
