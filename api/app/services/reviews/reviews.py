import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID

from pydantic import SecretStr, TypeAdapter

from app.config import Settings
from app.database import StorageUnavailable, Transaction
from app.integrations.elevenlabs.elevenlabs_sdk_errors import NotConfiguredError, TokenRequestError
from app.integrations.elevenlabs.elevenlabs_sdk_realtime import (
    CLIENT_SECRET_TTL_SECONDS,
    ElevenLabsRealtime,
    RealtimeCredential,
)
from app.integrations.github.github import GitHub, parse_github_url, path_parts
from app.integrations.github.github_models import (
    Changes,
    Comparison,
    Diff,
    File,
    Repo,
    Revision,
    SearchMatch,
    Side,
    TreeListing,
)
from app.repositories.reviews.reviews_map import ReviewRecord
from app.repositories.reviews.reviews_repository import ReviewRepository
from app.services.reviews.reviews_models import (
    BranchRequest,
    CreateReview,
    EndReview,
    FileReference,
    Highlight,
    PullRequestTarget,
    Review,
    ReviewError,
    ReviewResults,
    ReviewTarget,
    Summary,
    SummaryStatus,
    TranscriptTurn,
)
from app.services.reviews.reviews_prompt import instructions, tools

CREATION_LEASE_SECONDS = 30
CREATION_RATE_WINDOW = timedelta(minutes=1)
CREATION_RESOLUTION_SECONDS = 25
ISSUANCE_TIMEOUT_SECONDS = 10
FINALISATION_GRACE_SECONDS = 30
MAX_REFERENCES = 100
FINISHED_STATES = frozenset({"completed", "interrupted", "failed"})
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])
REFERENCES = TypeAdapter(list[FileReference])


def is_finished(record: ReviewRecord) -> bool:
    return record.state in FINISHED_STATES


def to_review(record: ReviewRecord) -> Review:
    if record.state == "creating":
        raise ValueError("Review target is unresolved")
    return Review(
        id=record.id,
        repo=Repo.model_validate(record.repo),
        target=ReviewTarget.model_validate(record.target),
        state=record.state,
        created_at=record.created_at,
        expires_at=record.expires_at,
        started_at=record.started_at,
        ended_at=record.ended_at,
    )


class ReviewService:
    def __init__(
        self,
        github: GitHub,
        voice: ElevenLabsRealtime,
        repository: ReviewRepository,
        settings: Settings,
    ) -> None:
        self._github, self._voice, self._repository = github, voice, repository
        self.settings = settings

    @property
    def available(self) -> bool:
        return self._voice.ready

    @staticmethod
    def _now() -> datetime:
        return datetime.now(UTC)

    @asynccontextmanager
    async def _transaction(self) -> AsyncGenerator[Transaction, None]:
        try:
            async with self._repository.transaction() as db:
                yield db
        except StorageUnavailable:
            raise ReviewError(
                "review_storage_unavailable", "Review storage is temporarily unavailable", 503
            ) from None

    async def _owned_review(
        self, db: Transaction, review_id: UUID, owner: UUID, *, lock: bool = False
    ) -> ReviewRecord:
        """Return the owner's live review, locking the row only when it will be updated."""
        now = self._now()
        await self._repository.interrupt_overdue_calls(db, now, owner)
        find = self._repository.lock_owned_review if lock else self._repository.find_owned_review
        record = await find(db, review_id, owner)
        if record is None:
            raise ReviewError("review_not_found", "Review not found", 404)
        if record.expires_at <= now:
            raise ReviewError("session_expired", "Review session has expired", 410)
        return record

    async def create(
        self, owner: UUID, key: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        try:
            async with asyncio.timeout(CREATION_LEASE_SECONDS + 1):
                while True:
                    record, reserved = await self._reserve_creation(owner, key, request)
                    if reserved:
                        break
                    if record.state != "creating":
                        return to_review(record)
                    # Another request is resolving this key. Wait without a DB connection.
                    await asyncio.sleep(0.2)
        except TimeoutError:
            raise ReviewError(
                "review_creating", "Review creation is still in progress", 409
            ) from None
        return await self._resolve_and_save(record.id, request, token=token)

    async def _reserve_creation(
        self, owner: UUID, key: UUID, request: CreateReview
    ) -> tuple[ReviewRecord, bool]:
        """Return the review already using `key`, or reserve a new placeholder for it."""
        payload = request.model_dump(mode="json")
        async with self._transaction() as db:
            await self._repository.lock_capacity_checks(db)
            now = self._now()
            await self._repository.interrupt_overdue_calls(db, now, owner)
            existing = await self._repository.lock_review_by_idempotency_key(db, owner, key)
            if existing is not None and existing.expires_at > now:
                if existing.request != payload:
                    raise ReviewError(
                        "idempotency_conflict",
                        "This key was used for a different review target",
                        409,
                    )
                return existing, False
            if existing is not None:
                await self._repository.delete_review(db, existing)
            if (
                await self._repository.count_unexpired_reviews(db, now)
                >= self.settings.session_capacity
            ):
                raise ReviewError("capacity_exceeded", "Review capacity reached", 429, 60)
            total, own = await self._repository.count_creations_since(
                db, owner, now - CREATION_RATE_WINDOW
            )
            if (
                total >= self.settings.creations_per_minute
                or own >= self.settings.creations_per_owner_per_minute
            ):
                raise ReviewError("rate_limited", "Too many review requests", 429, 60)
            record = self._repository.add_creating_review(
                db,
                owner=owner,
                key=key,
                request=payload,
                created_at=now,
                expires_at=now + timedelta(seconds=CREATION_LEASE_SECONDS),
            )
            return record, True

    async def _resolve_and_save(
        self, review_id: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        """Pin the GitHub target for a reserved review, or release the reservation on failure."""
        try:
            try:
                async with asyncio.timeout(CREATION_RESOLUTION_SECONDS):
                    repo, target, comparison = await self._resolve_target(request, token=token)
            except TimeoutError:
                raise ReviewError(
                    "github_unavailable", "GitHub target resolution timed out", 502
                ) from None
            async with self._transaction() as db:
                record = await self._repository.lock_review(db, review_id)
                now = self._now()
                if record is None or record.expires_at <= now:
                    raise ReviewError("session_expired", "Review creation has expired", 410)
                record.repo = repo.model_dump(mode="json")
                record.target = target.model_dump(mode="json")
                record.comparison = comparison.model_dump(mode="json") if comparison else None
                record.state = "ready"
                record.created_at = now
                record.expires_at = now + timedelta(seconds=self.settings.session_ttl_seconds)
                return to_review(record)
        except (Exception, asyncio.CancelledError):
            # A crashed worker leaves the same reservation to expire automatically.
            with suppress(ReviewError):
                async with self._transaction() as db:
                    record = await self._repository.lock_review(db, review_id)
                    if record is not None and record.state == "creating":
                        await self._repository.delete_review(db, record)
            raise

    async def _resolve_target(
        self, request: CreateReview, *, token: SecretStr
    ) -> tuple[Repo, ReviewTarget, Comparison | None]:
        if isinstance(request, PullRequestTarget):
            name, number = parse_github_url(request.pull_request_url, pull=True)
        else:
            name, number = parse_github_url(request.repo_url)
        metadata = await self._github.repository(name, token=token)
        base = None
        if number is not None:
            base, head = await self._github.pull_request(metadata, number, token=token)
        elif isinstance(request, BranchRequest):
            base, head = await asyncio.gather(
                self._github.branch(
                    metadata, request.base_branch or metadata.default_branch, token=token
                ),
                self._github.branch(metadata, request.head_branch, token=token),
            )
        else:
            head = await self._github.branch(metadata, metadata.default_branch, token=token)
        comparison = await self._github.compare(base, head, token=token) if base else None
        owner, repo_name = metadata.full_name.split("/")
        return (
            Repo(
                owner=owner,
                name=repo_name,
                full_name=metadata.full_name,
                description=metadata.description,
                language=metadata.language,
                default_branch=metadata.default_branch,
                commit_sha=head.commit_sha,
                html_url=f"https://github.com/{metadata.full_name}",
            ),
            ReviewTarget(
                mode=request.mode,
                head=head,
                base=base,
                merge_base=Revision(
                    repo_full_name=metadata.full_name, commit_sha=comparison.merge_base_sha
                )
                if comparison
                else None,
                pull_request_number=number,
            ),
            comparison,
        )

    async def list_for_owner(self, owner: UUID) -> list[Review]:
        now = self._now()
        async with self._transaction() as db:
            await self._repository.interrupt_overdue_calls(db, now, owner)
            records = await self._repository.list_owner_reviews(db, owner, now)
        return [to_review(record) for record in records]

    async def get(self, review_id: UUID, owner: UUID) -> Review:
        async with self._transaction() as db:
            return to_review(await self._owned_review(db, review_id, owner))

    async def start(self, review_id: UUID, owner: UUID) -> tuple[Review, RealtimeCredential]:
        async with self._transaction() as db:
            await self._repository.lock_capacity_checks(db)
            record = await self._owned_review(db, review_id, owner, lock=True)
            if record.state != "ready":
                raise ReviewError("session_already_started", "Review cannot be started again", 409)
            if not self._voice.ready:
                raise ReviewError(
                    "integration_unavailable", "ElevenLabs Realtime is not configured", 503
                )
            now = self._now()
            reserved = await self._repository.count_reserved_call_slots(db, now)
            if reserved >= self.settings.concurrent_reviews:
                raise ReviewError("capacity_exceeded", "All review call slots are in use", 429, 60)
            latest_connect = now + timedelta(
                seconds=ISSUANCE_TIMEOUT_SECONDS + CLIENT_SECRET_TTL_SECONDS
            )
            record.slot_until = latest_connect + timedelta(
                seconds=self.settings.review_max_duration_seconds
            )
            record.finalisation_until = record.slot_until + timedelta(
                seconds=FINALISATION_GRACE_SECONDS
            )
            record.state = "connecting"
            record.started_at = now
            record.expires_at = max(
                record.expires_at, record.finalisation_until + timedelta(minutes=5)
            )
            review = to_review(record)
        try:
            async with asyncio.timeout(ISSUANCE_TIMEOUT_SECONDS):
                credential = await self._voice.create_client_secret(
                    instructions(review), tools(review)
                )
        except (NotConfiguredError, TokenRequestError, TimeoutError, asyncio.CancelledError) as exc:
            await self._mark_start_failed(review_id, owner)
            if isinstance(exc, asyncio.CancelledError):
                raise
            # Issuance might have succeeded upstream. Retain the reservation until its safe limit.
            raise ReviewError(
                "connection_failed", "Could not start the voice review", 502
            ) from None
        try:
            connect_until = datetime.fromtimestamp(credential.expires_at, UTC)
            if not self._now() < connect_until <= latest_connect:
                raise ValueError("Credential expiry exceeds the reservation")
        except (ValueError, OverflowError, OSError):
            await self._mark_start_failed(review_id, owner)
            raise ReviewError(
                "connection_failed", "Voice service returned an invalid expiry", 502
            ) from None
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner, lock=True)
            if is_finished(record):
                raise ReviewError("invalid_session_state", "Review has already ended", 409)
            record.connect_until = connect_until
            record.slot_until = connect_until + timedelta(
                seconds=self.settings.review_max_duration_seconds
            )
            record.finalisation_until = record.slot_until + timedelta(
                seconds=FINALISATION_GRACE_SECONDS
            )
            return to_review(record), credential

    async def _mark_start_failed(self, review_id: UUID, owner: UUID) -> None:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner, lock=True)
            if not is_finished(record):
                record.state = "failed"
                record.ended_at = self._now()

    async def mark_connected(self, review_id: UUID, owner: UUID) -> Review:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner, lock=True)
            if record.state == "active":
                return to_review(record)
            now = self._now()
            if (
                record.state != "connecting"
                or record.connect_until is None
                or record.connect_until <= now
            ):
                raise ReviewError("invalid_session_state", "Review is not awaiting connection", 409)
            record.state = "active"
            return to_review(record)

    async def end(self, review_id: UUID, owner: UUID, result: EndReview) -> Review:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner, lock=True)
            if is_finished(record):
                return to_review(record)
            if record.state not in {"connecting", "active"}:
                raise ReviewError("invalid_session_state", "Review has not started", 409)
            if record.state == "active":
                record.slot_until = None
            record.state = result.outcome
            record.ended_at = self._now()
            record.transcript = [turn.model_dump(mode="json") for turn in result.transcript]
            record.summary = result.summary.model_dump(mode="json") if result.summary else None
            return to_review(record)

    async def results(self, review_id: UUID, owner: UUID) -> ReviewResults:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner)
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

    async def tree(
        self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr
    ) -> TreeListing:
        review = await self.get(review_id, owner)
        return await self._github.tree(review.target.head, path, token=token)

    async def search(
        self, review_id: UUID, owner: UUID, query: str, *, token: SecretStr
    ) -> list[SearchMatch]:
        review = await self.get(review_id, owner)
        return await self._github.search(review.target.head, query, token=token)

    def _stored_comparison(self, record: ReviewRecord) -> Comparison:
        if record.comparison is None:
            raise ReviewError("comparison_unavailable", "This review has no comparison", 409)
        return Comparison.model_validate(record.comparison)

    async def changes(self, review_id: UUID, owner: UUID, *, token: SecretStr) -> Changes:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner)
        target = ReviewTarget.model_validate(record.target)
        comparison = self._stored_comparison(record)
        await self._check_repositories_public(target, token=token)
        return Changes(
            changes=[item.change for item in comparison.files], truncated=comparison.truncated
        )

    async def diff(self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr) -> Diff:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner)
        target = ReviewTarget.model_validate(record.target)
        comparison = self._stored_comparison(record)
        path_parts(path)
        for item in comparison.files:
            if item.change.path == path:
                await self._check_repositories_public(target, token=token)
                return item
        raise ReviewError("path_not_found", "File is not in the pinned comparison", 404)

    async def _check_repositories_public(self, target: ReviewTarget, *, token: SecretStr) -> None:
        repositories = {target.head.repo_full_name}
        if target.base:
            repositories.add(target.base.repo_full_name)
        await asyncio.gather(*(self._github.repository(name, token=token) for name in repositories))

    def _revision_and_path(
        self, record: ReviewRecord, path: str, side: Side
    ) -> tuple[Revision, str]:
        """Return the pinned revision for `side`, using the old path for renamed files."""
        target = ReviewTarget.model_validate(record.target)
        if side == "head":
            return target.head, path
        before = target.merge_base
        if before is None:
            raise ReviewError("comparison_unavailable", "This review has no before revision", 409)
        change = next(
            (
                item.change
                for item in self._stored_comparison(record).files
                if item.change.path == path
            ),
            None,
        )
        return before, (change.previous_path or path) if change else path

    async def file(
        self, review_id: UUID, owner: UUID, path: str, side: Side, *, token: SecretStr
    ) -> File:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner)
        revision, resolved = self._revision_and_path(record, path, side)
        path_parts(path)
        return await self._github.file(revision, resolved, token=token)

    async def add_reference(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner)
        revision, resolved = self._revision_and_path(record, highlight.path, highlight.side)
        path_parts(highlight.path)
        file = await self._github.file(revision, resolved, token=token)
        start, end = highlight.start_line, highlight.end_line
        line_count = file.content.count("\n") + int(
            bool(file.content) and not file.content.endswith("\n")
        )
        if start > end or end > line_count:
            raise ReviewError("invalid_line_range", "Line range is outside the displayed file", 422)
        anchor = f"#L{start}" if start == end else f"#L{start}-L{end}"
        reference = FileReference(
            path=file.path,
            side=highlight.side,
            start_line=start,
            end_line=end,
            commit_sha=revision.commit_sha,
            html_url=file.html_url + anchor,
        )
        payload = reference.model_dump(mode="json")
        async with self._transaction() as db:
            record = await self._owned_review(db, review_id, owner, lock=True)
            if payload in record.references:
                return reference
            if is_finished(record):
                raise ReviewError("invalid_session_state", "Review has already ended", 409)
            if len(record.references) >= MAX_REFERENCES:
                raise ReviewError("capacity_exceeded", "Review reference limit reached", 429)
            record.references = [*record.references, payload]
        return reference

    async def cleanup(self) -> None:
        """Delete expired reviews, interrupt overdue calls and drop old creation counts."""
        now = self._now()
        async with self._transaction() as db:
            await self._repository.lock_capacity_checks(db)
            await self._repository.delete_expired_reviews(db, now)
            await self._repository.interrupt_overdue_calls(db, now)
            await self._repository.delete_creations_before(db, now - CREATION_RATE_WINDOW)
