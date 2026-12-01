import asyncio
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from pydantic import SecretStr

from app.config import Settings
from app.integrations.github.github import GitHub, parse_github_url
from app.integrations.github.github_models import Comparison, PinnedTarget, Repo
from app.repositories.reviews.reviews_map import ReviewRecord
from app.repositories.reviews.reviews_repository import ReviewWithCall
from app.repositories.voice.voice_map import CallRecord
from app.services.reviews.reviews_models import (
    BranchRequest,
    CreateReview,
    PinnedCode,
    PullRequestTarget,
    Review,
    ReviewState,
    ReviewTarget,
)
from app.utils.errors import AppError
from app.utils.transaction import Transaction, TransactionFactory

CREATION_LEASE = timedelta(seconds=30)
CREATION_RATE_WINDOW = timedelta(minutes=1)
GITHUB_RESOLUTION_SECONDS = 25


def call_progress(call: CallRecord | None) -> tuple[ReviewState, datetime | None]:
    """The review's state and end time, which come from its call once one has started."""
    if call is None:
        return "ready", None
    if call.state in {"connecting", "active"} and call.finalisation_until <= datetime.now(UTC):
        # A call that never submitted its results ends when its finalisation window closes.
        return "interrupted", call.finalisation_until
    return call.state, call.ended_at


def to_review(record: ReviewRecord, call: CallRecord | None) -> Review:
    state, ended_at = call_progress(call)
    return Review(
        id=record.id,
        repo=Repo.model_validate(record.repo),
        target=ReviewTarget.model_validate(record.target),
        state=state,
        created_at=record.created_at,
        started_at=call.started_at if call else None,
        ended_at=ended_at,
    )


class ReviewService:
    """Creating, reading and deleting reviews. The voice and code services read reviews here."""

    def __init__(
        self, *, transaction: TransactionFactory, github: GitHub, settings: Settings
    ) -> None:
        self._transaction = transaction
        self._github = github
        self._settings = settings

    async def create_review(
        self, owner: UUID, key: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        """Create a review for `key`, or return the one already created with it."""
        record = await self._claim_idempotency_key(owner, key, request)
        if record.target is not None:
            return await self.get_review(record.id, owner)
        try:
            return await self._save_resolved_target(record.id, request, token=token)
        except (Exception, asyncio.CancelledError):
            await self._delete_reservation(record.id)
            raise

    async def list_reviews(self, owner: UUID) -> list[Review]:
        async with self._transaction() as tx:
            rows = await tx.reviews.list_owned(owner)
        return [to_review(record, call) for record, call in rows]

    async def get_review(self, review_id: UUID, owner: UUID) -> Review:
        async with self._transaction() as tx:
            return await self.find_review(tx, review_id, owner)

    async def find_review(
        self, tx: Transaction, review_id: UUID, owner: UUID, *, lock: bool = False
    ) -> Review:
        """Read the owner's review in the caller's transaction.

        `lock` holds the review until that transaction ends, so a caller can change the review's
        call without racing another request for the same review."""
        record, call = await self._find(tx, review_id, owner, lock=lock)
        return to_review(record, call)

    async def get_pinned_code(self, review_id: UUID, owner: UUID) -> PinnedCode:
        """The revisions and stored comparison that every code read for this review uses."""
        async with self._transaction() as tx:
            record, _ = await self._find(tx, review_id, owner, lock=False)
        return PinnedCode(
            target=ReviewTarget.model_validate(record.target),
            comparison=Comparison.model_validate(record.comparison) if record.comparison else None,
        )

    async def delete_review(self, review_id: UUID, owner: UUID) -> None:
        """Delete the owner's review with its call, transcript and highlights.

        A call in progress must end first, so a live call never loses its review."""
        async with self._transaction() as tx:
            record, call = await self._find(tx, review_id, owner, lock=True)
            state, _ = call_progress(call)
            if state in {"connecting", "active"}:
                raise AppError("review_in_progress", "End the call before deleting the review", 409)
            await tx.reviews.delete(record)

    async def clean_up(self) -> None:
        """Delete abandoned creation placeholders and old creation counts."""
        async with self._transaction() as tx:
            await tx.reviews.delete_abandoned_placeholders()
            await tx.reviews.delete_creations_before(datetime.now(UTC) - CREATION_RATE_WINDOW)

    async def _find(
        self, tx: Transaction, review_id: UUID, owner: UUID, *, lock: bool
    ) -> ReviewWithCall:
        found = await tx.reviews.find_owned(review_id, owner, lock=lock)
        if found is None:
            raise AppError("review_not_found", "Review not found", 404)
        return found

    async def _claim_idempotency_key(
        self, owner: UUID, key: UUID, request: CreateReview
    ) -> ReviewRecord:
        """Return the review already made with `key`, or reserve `key` with a placeholder."""
        payload = request.model_dump(mode="json")
        async with self._transaction() as tx:
            await tx.reviews.lock_creation_limits()
            existing = await tx.reviews.lock_by_idempotency_key(owner, key)
            created_at = datetime.now(UTC)
            if existing is not None and (
                existing.creating_until is None or existing.creating_until > created_at
            ):
                if existing.request != payload:
                    raise AppError(
                        "idempotency_conflict",
                        "This key was used for a different review target",
                        409,
                    )
                if existing.target is None:
                    raise AppError(
                        "review_creating",
                        "Review creation is still in progress",
                        409,
                        retry_after=1,
                    )
                return existing
            if existing is not None:
                await tx.reviews.delete(existing)
            everyone, own = await tx.reviews.count_creations_since(
                owner, created_at - CREATION_RATE_WINDOW
            )
            if (
                everyone >= self._settings.creations_per_minute
                or own >= self._settings.creations_per_owner_per_minute
            ):
                raise AppError("rate_limited", "Too many review requests", 429, retry_after=60)
            record = ReviewRecord(
                id=uuid4(),
                user_id=owner,
                idempotency_key=key,
                request=payload,
                created_at=created_at,
                creating_until=created_at + CREATION_LEASE,
            )
            tx.reviews.add_creating(record)
            return record

    async def _save_resolved_target(
        self, review_id: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        """Pin the request's target on GitHub and store it on the reserved review."""
        try:
            async with asyncio.timeout(GITHUB_RESOLUTION_SECONDS):
                pinned = await self._resolve_on_github(request, token=token)
        except TimeoutError:
            raise AppError(
                "github_unavailable", "GitHub target resolution timed out", 502
            ) from None
        target = ReviewTarget(
            mode=request.mode,
            head=pinned.head,
            base=pinned.base,
            merge_base=pinned.merge_base,
            pull_request_number=pinned.pull_request_number,
        )
        async with self._transaction() as tx:
            record = await tx.reviews.lock(review_id)
            # Past its lease, another request with the same key may have replaced the placeholder.
            if (
                record is None
                or record.creating_until is None
                or record.creating_until <= datetime.now(UTC)
            ):
                raise AppError("review_creation_timed_out", "Review creation took too long", 409)
            record.repo = pinned.repo.model_dump(mode="json")
            record.target = target.model_dump(mode="json")
            record.comparison = (
                pinned.comparison.model_dump(mode="json") if pinned.comparison else None
            )
            record.created_at = datetime.now(UTC)
            record.creating_until = None
            return to_review(record, None)

    async def _resolve_on_github(self, request: CreateReview, *, token: SecretStr) -> PinnedTarget:
        if isinstance(request, PullRequestTarget):
            name, number = parse_github_url(request.pull_request_url, pull=True)
            return await self._github.pin(name, pull_number=number, token=token)
        name, _ = parse_github_url(request.repo_url)
        if isinstance(request, BranchRequest):
            return await self._github.pin(
                name, head_branch=request.head_branch, base_branch=request.base_branch, token=token
            )
        return await self._github.pin(name, token=token)

    async def _delete_reservation(self, review_id: UUID) -> None:
        """Free the key after a failed creation. If this fails too, the lease expires it."""
        with suppress(Exception):
            async with self._transaction() as tx:
                record = await tx.reviews.lock(review_id)
                if record is not None and record.target is None:
                    await tx.reviews.delete(record)
