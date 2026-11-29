from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

# Matches ck_reviews_sessions_state. "creating" is a placeholder while the target resolves.
StoredReviewState = Literal[
    "creating", "ready", "connecting", "active", "completed", "interrupted", "failed"
]


class ReviewRecord(Base):
    __tablename__ = "sessions"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_reviews_sessions_owner_key"),
        CheckConstraint(
            "state IN ('creating', 'ready', 'connecting', 'active', 'completed', "
            "'interrupted', 'failed')",
            name="ck_reviews_sessions_state",
        ),
        CheckConstraint(
            "(state = 'creating' AND repo IS NULL AND target IS NULL) "
            "OR (state <> 'creating' AND repo IS NOT NULL AND target IS NOT NULL)",
            name="ck_reviews_sessions_resolved",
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
    state: Mapped[StoredReviewState] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    slot_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    connect_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finalisation_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    transcript: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    summary: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    references: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)


class ReviewCreation(Base):
    __tablename__ = "creation_attempts"
    __table_args__ = (
        Index("ix_reviews_creation_attempts_owner_time", "user_id", "created_at"),
        {"schema": "reviews"},
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("auth.users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
