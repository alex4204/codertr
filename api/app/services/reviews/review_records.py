"""Reading stored reviews, shared by the review, voice and code services."""

from datetime import UTC, datetime
from uuid import UUID

from app.integrations.github.github import path_parts
from app.integrations.github.github_models import Comparison, Repo, Revision, Side
from app.repositories.reviews.reviews_map import ReviewRecord
from app.services.reviews.reviews_models import Review, ReviewTarget
from app.utils.errors import AppError
from app.utils.transaction import Transaction, TransactionFactory

FINISHED_STATES = frozenset({"completed", "interrupted", "failed"})


def now() -> datetime:
    return datetime.now(UTC)


def is_finished(record: ReviewRecord) -> bool:
    return record.state in FINISHED_STATES


def to_review(record: ReviewRecord) -> Review:
    if record.state == "creating":
        raise ValueError("Review target is unresolved")
    return Review(
        id=record.id,
        repo=Repo.model_validate(record.repo),
        target=get_review_target(record),
        state=record.state,
        created_at=record.created_at,
        expires_at=record.expires_at,
        started_at=record.started_at,
        ended_at=record.ended_at,
    )


def get_review_target(record: ReviewRecord) -> ReviewTarget:
    return ReviewTarget.model_validate(record.target)


def get_comparison(record: ReviewRecord) -> Comparison:
    if record.comparison is None:
        raise AppError("comparison_unavailable", "This review has no comparison", 409)
    return Comparison.model_validate(record.comparison)


def get_pinned_file_location(record: ReviewRecord, path: str, side: Side) -> tuple[Revision, str]:
    """Return the pinned revision for `side`, and the old path when the file was renamed."""
    path_parts(path)
    target = get_review_target(record)
    if side == "head":
        return target.head, path
    if target.merge_base is None:
        raise AppError("comparison_unavailable", "This review has no before revision", 409)
    change = next((f.change for f in get_comparison(record).files if f.change.path == path), None)
    return target.merge_base, (change.previous_path or path) if change else path


async def get_live_review(
    tx: Transaction, review_id: UUID, owner: UUID, *, lock: bool = False
) -> ReviewRecord:
    """Return the owner's unexpired review, locking its row when the caller will update it."""
    await tx.reviews.interrupt_overdue_calls(owner)
    find = tx.reviews.lock_owned if lock else tx.reviews.find_owned
    record = await find(review_id, owner)
    if record is None:
        raise AppError("review_not_found", "Review not found", 404)
    if record.expires_at <= now():
        raise AppError("session_expired", "Review session has expired", 410)
    return record


async def read_live_review(
    transaction: TransactionFactory, review_id: UUID, owner: UUID
) -> ReviewRecord:
    """Read the owner's unexpired review in its own transaction, without locking it."""
    async with transaction() as tx:
        return await get_live_review(tx, review_id, owner)
