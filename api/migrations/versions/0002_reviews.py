"""Create the reviews schema: each review's owner and pinned target."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002_reviews"
down_revision = "0001_auth"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA reviews")
    op.create_table(
        "reviews",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("auth.users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("repo", postgresql.JSONB(), nullable=False),
        sa.Column("target", postgresql.JSONB(), nullable=False),
        sa.Column("comparison", postgresql.JSONB()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        schema="reviews",
    )
    op.create_index(
        "ix_reviews_reviews_owner_time", "reviews", ["user_id", "created_at"], schema="reviews"
    )


def downgrade() -> None:
    op.drop_table("reviews", schema="reviews")
    op.execute("DROP SCHEMA reviews")
