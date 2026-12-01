"""Keep reviews until their owner deletes them: only a creation placeholder has a lease."""

import sqlalchemy as sa
from alembic import op

revision = "0004_keep_reviews"
down_revision = "0003_voice"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "reviews",
        sa.Column("creating_until", sa.DateTime(timezone=True)),
        schema="reviews",
    )
    op.execute("UPDATE reviews.reviews SET creating_until = expires_at WHERE target IS NULL")
    op.create_check_constraint(
        "ck_reviews_reviews_lease",
        "reviews",
        "(target IS NULL) = (creating_until IS NOT NULL)",
        schema="reviews",
    )
    op.create_index(
        "ix_reviews_reviews_creating_until", "reviews", ["creating_until"], schema="reviews"
    )
    op.drop_index("ix_reviews_reviews_expires_at", "reviews", schema="reviews")
    op.drop_column("reviews", "expires_at", schema="reviews")


def downgrade() -> None:
    op.add_column(
        "reviews",
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        schema="reviews",
    )
    # Restore the old two-hour expiry, counted from now so kept reviews are not deleted at once.
    op.execute(
        "UPDATE reviews.reviews "
        "SET expires_at = coalesce(creating_until, now() + interval '2 hours')"
    )
    op.alter_column("reviews", "expires_at", nullable=False, schema="reviews")
    op.create_index("ix_reviews_reviews_expires_at", "reviews", ["expires_at"], schema="reviews")
    op.drop_index("ix_reviews_reviews_creating_until", "reviews", schema="reviews")
    op.drop_constraint("ck_reviews_reviews_lease", "reviews", schema="reviews")
    op.drop_column("reviews", "creating_until", schema="reviews")
