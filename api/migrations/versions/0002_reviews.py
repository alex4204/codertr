"""Create the reviews schema: reviews and the creation attempts that rate-limit them."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002_reviews"
down_revision = "0001_auth"
branch_labels = None
depends_on = None


def owner() -> sa.Column[sa.Uuid]:
    return sa.Column(
        "user_id", sa.Uuid(), sa.ForeignKey("auth.users.id", ondelete="CASCADE"), nullable=False
    )


def upgrade() -> None:
    op.execute("CREATE SCHEMA reviews")
    op.create_table(
        "reviews",
        sa.Column("id", sa.Uuid(), primary_key=True),
        owner(),
        sa.Column("idempotency_key", sa.Uuid(), nullable=False),
        sa.Column("request", postgresql.JSONB(), nullable=False),
        sa.Column("repo", postgresql.JSONB()),
        sa.Column("target", postgresql.JSONB()),
        sa.Column("comparison", postgresql.JSONB()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "idempotency_key", name="uq_reviews_reviews_owner_key"),
        sa.CheckConstraint("(repo IS NULL) = (target IS NULL)", name="ck_reviews_reviews_resolved"),
        schema="reviews",
    )
    op.create_index("ix_reviews_reviews_expires_at", "reviews", ["expires_at"], schema="reviews")
    op.create_table(
        "creation_attempts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        owner(),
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
    op.drop_table("reviews", schema="reviews")
    op.execute("DROP SCHEMA reviews")
