import asyncio
from contextlib import suppress
from datetime import timedelta
from uuid import UUID, uuid4

from pydantic import SecretStr, TypeAdapter

from app.config import Settings
from app.integrations.github.github import GitHub, parse_github_url
from app.integrations.github.github_models import PinnedTarget
from app.repositories.reviews.reviews_map import ReviewRecord
from app.services.reviews.review_records import (
    is_finished,
    now,
    to_review,
)
from app.services.reviews.reviews_models import (
    BranchRequest,
    CreateReview,
    FileReference,
    PullRequestTarget,
    Review,
    ReviewResults,
    ReviewTarget,
    Summary,
    SummaryStatus,
    TranscriptTurn,
)
from app.utils.errors import AppError
from app.utils.transaction import Transaction, TransactionFactory

CREATION_LEASE = timedelta(seconds=30)
CREATION_RATE_WINDOW = timedelta(minutes=1)
GITHUB_RESOLUTION_SECONDS = 25
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])
REFERENCES = TypeAdapter(list[FileReference])


class ReviewService:
    """Creating, listing and expiring reviews, and reading their results."""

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
        if record.state != "creating":
            return to_review(record)
        try:
            return await self._save_resolved_target(record.id, request, token=token)
        except (Exception, asyncio.CancelledError):
            await self._delete_reservation(record.id)
            raise

    async def list_reviews(self, owner: UUID) -> list[Review]:
        async with self._transaction() as tx:
            await tx.reviews.interrupt_overdue_calls(owner)
            records = await tx.reviews.list_owned(owner)
        return [to_review(record) for record in records]

    async def get_review(self, review_id: UUID, owner: UUID) -> Review:
        return to_review(await self.get_record(review_id, owner))

    async def get_record(self, review_id: UUID, owner: UUID) -> ReviewRecord:
        """The owner's unexpired review as stored, read in its own transaction."""
        async with self._transaction() as tx:
            return await self._find_record(tx, review_id, owner, lock=False)

    async def lock_record(self, tx: Transaction, review_id: UUID, owner: UUID) -> ReviewRecord:
        """The owner's unexpired review, row-locked in the caller's transaction for an update."""
        return await self._find_record(tx, review_id, owner, lock=True)

    async def get_results(self, review_id: UUID, owner: UUID) -> ReviewResults:
        record = await self.get_record(review_id, owner)
        finished = is_finished(record)
        status: SummaryStatus = "pending"
        if finished:
            status = "available" if record.summary is not None else "unavailable"
        return ReviewResults(
            review_id=review_id,
            state=to_review(record).state,
            transcript=TRANSCRIPT.validate_python(record.transcript),
            summary=Summary.model_validate(record.summary) if record.summary else None,
            summary_status=status,
            files_discussed=REFERENCES.validate_python(record.references),
            final=finished,
            expires_at=record.expires_at,
        )

    async def clean_up_expired(self) -> None:
        """Delete expired reviews and old creation counts, and interrupt overdue calls."""
        async with self._transaction() as tx:
            await tx.reviews.delete_expired()
            await tx.reviews.interrupt_overdue_calls()
            await tx.reviews.delete_creations_before(now() - CREATION_RATE_WINDOW)

    async def _find_record(
        self, tx: Transaction, review_id: UUID, owner: UUID, *, lock: bool
    ) -> ReviewRecord:
        await tx.reviews.interrupt_overdue_calls(owner)
        find = tx.reviews.lock_owned if lock else tx.reviews.find_owned
        record = await find(review_id, owner)
        if record is None:
            raise AppError("review_not_found", "Review not found", 404)
        if record.expires_at <= now():
            raise AppError("session_expired", "Review session has expired", 410)
        return record

    async def _claim_idempotency_key(
        self, owner: UUID, key: UUID, request: CreateReview
    ) -> ReviewRecord:
        """Return the review already made with `key`, or reserve `key` with a placeholder."""
        payload = request.model_dump(mode="json")
        async with self._transaction() as tx:
            await tx.reviews.lock_creation_limits()
            await tx.reviews.interrupt_overdue_calls(owner)
            existing = await tx.reviews.lock_by_idempotency_key(owner, key)
            if existing is not None and existing.expires_at > now():
                if existing.request != payload:
                    raise AppError(
                        "idempotency_conflict",
                        "This key was used for a different review target",
                        409,
                    )
                if existing.state == "creating":
                    raise AppError(
                        "review_creating",
                        "Review creation is still in progress",
                        409,
                        retry_after=1,
                    )
                return existing
            if existing is not None:
                await tx.reviews.delete(existing)
            if await tx.reviews.count_unexpired() >= self._settings.session_capacity:
                raise AppError("capacity_exceeded", "Review capacity reached", 429, retry_after=60)
            everyone, own = await tx.reviews.count_creations_since(
                owner, now() - CREATION_RATE_WINDOW
            )
            if (
                everyone >= self._settings.creations_per_minute
                or own >= self._settings.creations_per_owner_per_minute
            ):
                raise AppError("rate_limited", "Too many review requests", 429, retry_after=60)
            created_at = now()
            record = ReviewRecord(
                id=uuid4(),
                user_id=owner,
                idempotency_key=key,
                request=payload,
                state="creating",
                created_at=created_at,
                expires_at=created_at + CREATION_LEASE,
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
            if record is None or record.expires_at <= now():
                raise AppError("session_expired", "Review creation has expired", 410)
            record.repo = pinned.repo.model_dump(mode="json")
            record.target = target.model_dump(mode="json")
            record.comparison = (
                pinned.comparison.model_dump(mode="json") if pinned.comparison else None
            )
            record.state = "ready"
            record.created_at = now()
            record.expires_at = record.created_at + timedelta(
                seconds=self._settings.session_ttl_seconds
            )
            return to_review(record)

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
                if record is not None and record.state == "creating":
                    await tx.reviews.delete(record)
