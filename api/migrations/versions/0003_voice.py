"""Create the voice schema: each review's call, the code highlighted during it and the
ElevenLabs time each call was charged."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0003_voice"
down_revision = "0002_reviews"
branch_labels = None
depends_on = None


def review_id() -> sa.Column[sa.Uuid]:
    return sa.Column(
        "review_id",
        sa.Uuid(),
        sa.ForeignKey("reviews.reviews.id", ondelete="CASCADE"),
        primary_key=True,
    )


def upgrade() -> None:
    op.execute("CREATE SCHEMA voice")
    op.create_table(
        "calls",
        review_id(),
        sa.Column("state", sa.String(16), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True)),
        sa.Column("slot_until", sa.DateTime(timezone=True)),
        sa.Column("connect_until", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finalisation_until", sa.DateTime(timezone=True), nullable=False),
        sa.Column("transcript", postgresql.JSONB(), nullable=False),
        sa.Column("summary", postgresql.JSONB()),
        sa.Column("summary_status", sa.String(16)),
        sa.Column("summary_claimed_until", sa.DateTime(timezone=True)),
        sa.CheckConstraint(
            "state IN ('connecting', 'active', 'completed', 'interrupted', 'failed')",
            name="ck_voice_calls_state",
        ),
        sa.CheckConstraint(
            "summary_status IN ('pending', 'available', 'unavailable')",
            name="ck_voice_calls_summary_status",
        ),
        schema="voice",
    )
    op.create_index("ix_voice_calls_slot_until", "calls", ["slot_until"], schema="voice")
    op.create_table(
        "usage",
        sa.Column("review_id", sa.Uuid(), primary_key=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("seconds", sa.Integer(), nullable=False),
        schema="voice",
    )
    op.create_index("ix_voice_usage_started_at", "usage", ["started_at"], schema="voice")
    op.create_table(
        "file_references",
        review_id(),
        sa.Column("position", sa.Integer(), primary_key=True),
        sa.Column("path", sa.String(1024), nullable=False),
        sa.Column("side", sa.String(8), nullable=False),
        sa.Column("start_line", sa.Integer(), nullable=False),
        sa.Column("end_line", sa.Integer(), nullable=False),
        sa.Column("commit_sha", sa.String(40), nullable=False),
        sa.Column("html_url", sa.Text(), nullable=False),
        sa.UniqueConstraint(
            "review_id",
            "path",
            "side",
            "start_line",
            "end_line",
            name="uq_voice_file_references_lines",
        ),
        schema="voice",
    )


def downgrade() -> None:
    op.drop_table("file_references", schema="voice")
    op.drop_table("usage", schema="voice")
    op.drop_table("calls", schema="voice")
    op.execute("DROP SCHEMA voice")
