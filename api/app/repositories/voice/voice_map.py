from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

# Matches ck_voice_calls_state.
CallState = Literal["connecting", "active", "completed", "interrupted", "failed"]
# Matches ck_voice_calls_summary_status.
CallSummaryStatus = Literal["pending", "available", "unavailable"]


class CallRecord(Base):
    """A review's voice call, from its start to its submitted results."""

    __tablename__ = "calls"
    __table_args__ = (
        CheckConstraint(
            "state IN ('connecting', 'active', 'completed', 'interrupted', 'failed')",
            name="ck_voice_calls_state",
        ),
        CheckConstraint(
            "summary_status IN ('pending', 'available', 'unavailable')",
            name="ck_voice_calls_summary_status",
        ),
        {"schema": "voice"},
    )

    review_id: Mapped[UUID] = mapped_column(
        ForeignKey("reviews.reviews.id", ondelete="CASCADE"), primary_key=True
    )
    state: Mapped[CallState] = mapped_column(String(16))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    slot_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    connect_until: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    finalisation_until: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    transcript: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list)
    summary: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    # Set when the call ends. Pending until the API has written the summary or given up.
    summary_status: Mapped[CallSummaryStatus | None] = mapped_column(String(16))
    # While in the future, a worker is writing the pending summary and others leave it alone.
    summary_claimed_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class UsageRecord(Base):
    """ElevenLabs time charged for a call. It has no foreign key, so it outlives its review and
    deleting reviews cannot free the daily budget."""

    __tablename__ = "usage"
    __table_args__ = {"schema": "voice"}

    review_id: Mapped[UUID] = mapped_column(primary_key=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    seconds: Mapped[int]


class FileReferenceRecord(Base):
    """Code the viewer highlighted on a review, in the order it was shown."""

    __tablename__ = "file_references"
    __table_args__ = (
        UniqueConstraint(
            "review_id",
            "path",
            "side",
            "start_line",
            "end_line",
            name="uq_voice_file_references_lines",
        ),
        {"schema": "voice"},
    )

    review_id: Mapped[UUID] = mapped_column(
        ForeignKey("reviews.reviews.id", ondelete="CASCADE"), primary_key=True
    )
    position: Mapped[int] = mapped_column(primary_key=True)
    path: Mapped[str] = mapped_column(String(1024))
    side: Mapped[str] = mapped_column(String(8))
    start_line: Mapped[int]
    end_line: Mapped[int]
    commit_sha: Mapped[str] = mapped_column(String(40))
    html_url: Mapped[str] = mapped_column(Text)
