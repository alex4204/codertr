"""Persist CodeRTR review sessions and creation limits in PostgreSQL."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002_review_sessions"
down_revision = "0001_auth_sessions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA reviews")
    op.create_table(
        "sessions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("auth.users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("idempotency_key", sa.Uuid(), nullable=False),
        sa.Column("request", postgresql.JSONB(), nullable=False),
        sa.Column("repo", postgresql.JSONB()),
        sa.Column("target", postgresql.JSONB()),
        sa.Column("comparison", postgresql.JSONB()),
        sa.Column("state", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True)),
        sa.Column("ended_at", sa.DateTime(timezone=True)),
        sa.Column("slot_until", sa.DateTime(timezone=True)),
        sa.Column("connect_until", sa.DateTime(timezone=True)),
        sa.Column("finalisation_until", sa.DateTime(timezone=True)),
        sa.Column("transcript", postgresql.JSONB(), nullable=False),
        sa.Column("summary", postgresql.JSONB()),
        sa.Column("references", postgresql.JSONB(), nullable=False),
        sa.UniqueConstraint("user_id", "idempotency_key", name="uq_reviews_sessions_owner_key"),
        sa.CheckConstraint(
            "state IN ('creating', 'ready', 'connecting', 'active', 'completed', "
            "'interrupted', 'failed')",
            name="ck_reviews_sessions_state",
        ),
        sa.CheckConstraint(
            "(state = 'creating' AND repo IS NULL AND target IS NULL) "
            "OR (state <> 'creating' AND repo IS NOT NULL AND target IS NOT NULL)",
            name="ck_reviews_sessions_resolved",
        ),
        schema="reviews",
    )
    op.create_index("ix_reviews_sessions_expires_at", "sessions", ["expires_at"], schema="reviews")
    op.create_index("ix_reviews_sessions_slot_until", "sessions", ["slot_until"], schema="reviews")
    op.create_table(
        "creation_attempts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("auth.users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        schema="reviews",
    )
    op.create_index(
        "ix_reviews_creation_attempts_created_at",
        "creation_attempts",
        ["created_at"],
        schema="reviews",
    )
    op.create_index(
        "ix_reviews_creation_attempts_owner_time",
        "creation_attempts",
        ["user_id", "created_at"],
        schema="reviews",
    )


def downgrade() -> None:
    op.drop_table("creation_attempts", schema="reviews")
    op.drop_table("sessions", schema="reviews")
    op.execute("DROP SCHEMA reviews")
