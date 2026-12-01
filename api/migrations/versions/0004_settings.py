"""Create the settings schema: each user's own settings, starting with the reviewer's voice."""

import sqlalchemy as sa
from alembic import op

revision = "0004_settings"
down_revision = "0003_voice"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA settings")
    op.create_table(
        "user_settings",
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("auth.users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("voice", sa.String(64)),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        schema="settings",
    )


def downgrade() -> None:
    op.drop_table("user_settings", schema="settings")
    op.execute("DROP SCHEMA settings")
