"""Create the auth schema: GitHub users, sign-in sessions, OAuth attempts and rate limits."""

import sqlalchemy as sa
from alembic import op

revision = "0001_auth"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS auth")
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("github_user_id", sa.BigInteger(), nullable=False, unique=True),
        sa.Column("github_login", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("disabled_at", sa.DateTime(timezone=True)),
        schema="auth",
    )
    op.create_table(
        "sessions",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column(
            "user_id", sa.Uuid(), sa.ForeignKey("auth.users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("github_token_ciphertext", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        schema="auth",
    )
    op.create_index("ix_auth_sessions_user_id", "sessions", ["user_id"], schema="auth")
    op.create_index("ix_auth_sessions_expires_at", "sessions", ["expires_at"], schema="auth")
    op.create_table(
        "github_oauth_attempts",
        sa.Column("state_hash", sa.String(64), primary_key=True),
        sa.Column("nonce_hash", sa.String(64), nullable=False),
        sa.Column("pkce_verifier", sa.LargeBinary(), nullable=False),
        sa.Column("previous_session_hash", sa.String(64)),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        schema="auth",
    )
    op.create_index(
        "ix_auth_github_oauth_attempts_expires_at",
        "github_oauth_attempts",
        ["expires_at"],
        schema="auth",
    )
    op.create_table(
        "rate_limits",
        sa.Column("key", sa.String(120), primary_key=True),
        sa.Column("count", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        schema="auth",
    )
    op.create_index("ix_auth_rate_limits_expires_at", "rate_limits", ["expires_at"], schema="auth")


def downgrade() -> None:
    for name in ("rate_limits", "github_oauth_attempts", "sessions", "users"):
        op.drop_table(name, schema="auth")
    op.execute("DROP SCHEMA auth")
