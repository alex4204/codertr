"""Move each review's voice call and highlighted code into tables of their own."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0003_review_calls"
down_revision = "0002_review_sessions"
branch_labels = None
depends_on = None

CALL_COLUMNS = (
    "started_at",
    "ended_at",
    "slot_until",
    "connect_until",
    "finalisation_until",
    "transcript",
    "summary",
)


def review_id() -> sa.Column[sa.Uuid]:
    return sa.Column(
        "review_id",
        sa.Uuid(),
        sa.ForeignKey("reviews.sessions.id", ondelete="CASCADE"),
        primary_key=True,
    )


def upgrade() -> None:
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
        sa.CheckConstraint(
            "state IN ('connecting', 'active', 'completed', 'interrupted', 'failed')",
            name="ck_reviews_calls_state",
        ),
        schema="reviews",
    )
    op.create_index("ix_reviews_calls_slot_until", "calls", ["slot_until"], schema="reviews")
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
            name="uq_reviews_file_references_lines",
        ),
        schema="reviews",
    )
    op.execute(
        "INSERT INTO reviews.calls (review_id, state, " + ", ".join(CALL_COLUMNS) + ") "
        "SELECT id, state, started_at, ended_at, slot_until, "
        "coalesce(connect_until, started_at), finalisation_until, transcript, summary "
        "FROM reviews.sessions "
        "WHERE state NOT IN ('creating', 'ready') AND finalisation_until IS NOT NULL"
    )
    op.execute(
        "INSERT INTO reviews.file_references "
        "(review_id, position, path, side, start_line, end_line, commit_sha, html_url) "
        "SELECT s.id, r.position - 1, r.item->>'path', r.item->>'side', "
        "(r.item->>'start_line')::int, (r.item->>'end_line')::int, "
        "r.item->>'commit_sha', r.item->>'html_url' "
        'FROM reviews.sessions AS s, jsonb_array_elements(s."references") '
        "WITH ORDINALITY AS r(item, position)"
    )
    op.drop_constraint("ck_reviews_sessions_state", "sessions", schema="reviews")
    op.drop_constraint("ck_reviews_sessions_resolved", "sessions", schema="reviews")
    op.drop_index("ix_reviews_sessions_slot_until", "sessions", schema="reviews")
    for column in ("state", *CALL_COLUMNS, "references"):
        op.drop_column("sessions", column, schema="reviews")
    op.create_check_constraint(
        "ck_reviews_sessions_resolved",
        "sessions",
        "(repo IS NULL) = (target IS NULL)",
        schema="reviews",
    )


def downgrade() -> None:
    op.drop_constraint("ck_reviews_sessions_resolved", "sessions", schema="reviews")
    op.add_column(
        "sessions",
        sa.Column("state", sa.String(16), nullable=False, server_default="ready"),
        schema="reviews",
    )
    for name in ("started_at", "ended_at", "slot_until", "connect_until", "finalisation_until"):
        op.add_column("sessions", sa.Column(name, sa.DateTime(timezone=True)), schema="reviews")
    for name in ("transcript", "references"):
        op.add_column(
            "sessions",
            sa.Column(name, postgresql.JSONB(), nullable=False, server_default="[]"),
            schema="reviews",
        )
    op.add_column("sessions", sa.Column("summary", postgresql.JSONB()), schema="reviews")
    op.execute("UPDATE reviews.sessions SET state = 'creating' WHERE target IS NULL")
    op.execute(
        "UPDATE reviews.sessions AS s SET state = c.state, "
        + ", ".join(f"{name} = c.{name}" for name in CALL_COLUMNS)
        + " FROM reviews.calls AS c WHERE c.review_id = s.id"
    )
    op.execute(
        'UPDATE reviews.sessions AS s SET "references" = r.items FROM ('
        "SELECT review_id, jsonb_agg(jsonb_build_object("
        "'path', path, 'side', side, 'start_line', start_line, 'end_line', end_line, "
        "'commit_sha', commit_sha, 'html_url', html_url) ORDER BY position) AS items "
        "FROM reviews.file_references GROUP BY review_id) AS r WHERE r.review_id = s.id"
    )
    for name in ("state", "transcript", "references"):
        op.alter_column("sessions", name, server_default=None, schema="reviews")
    op.create_index("ix_reviews_sessions_slot_until", "sessions", ["slot_until"], schema="reviews")
    op.create_check_constraint(
        "ck_reviews_sessions_state",
        "sessions",
        "state IN ('creating', 'ready', 'connecting', 'active', 'completed', "
        "'interrupted', 'failed')",
        schema="reviews",
    )
    op.create_check_constraint(
        "ck_reviews_sessions_resolved",
        "sessions",
        "(state = 'creating' AND repo IS NULL AND target IS NULL) "
        "OR (state <> 'creating' AND repo IS NOT NULL AND target IS NOT NULL)",
        schema="reviews",
    )
    op.drop_table("file_references", schema="reviews")
    op.drop_table("calls", schema="reviews")
