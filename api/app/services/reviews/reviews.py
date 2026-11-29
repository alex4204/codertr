import asyncio
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from pydantic import SecretStr, TypeAdapter

from app.config import Settings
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
from app.utils.transaction import Transaction, TransactionFactory

CREATION_LEASE = timedelta(seconds=30)
CREATION_RATE_WINDOW = timedelta(minutes=1)
CREATION_RESOLUTION_SECONDS = 25
CREATION_POLL_SECONDS = 0.2
ISSUANCE_TIMEOUT_SECONDS = 10
FINALISATION_GRACE = timedelta(seconds=30)
RESULT_RETENTION = timedelta(minutes=5)
MAX_REFERENCES = 100
FINISHED_STATES = frozenset({"completed", "interrupted", "failed"})
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])
REFERENCES = TypeAdapter(list[FileReference])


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
        target=ReviewTarget.model_validate(record.target),
        state=record.state,
        created_at=record.created_at,
        expires_at=record.expires_at,
        started_at=record.started_at,
        ended_at=record.ended_at,
    )


def stored_comparison(record: ReviewRecord) -> Comparison:
    if record.comparison is None:
        raise ReviewError("comparison_unavailable", "This review has no comparison", 409)
    return Comparison.model_validate(record.comparison)


def already_ended() -> ReviewError:
    return ReviewError("invalid_session_state", "Review has already ended", 409)


def line_count(content: str) -> int:
    return content.count("\n") + int(bool(content) and not content.endswith("\n"))


class ReviewService:
    def __init__(
        self,
        transaction: TransactionFactory,
        github: GitHub,
        voice: ElevenLabsRealtime,
        settings: Settings,
    ) -> None:
        self._transaction, self._github, self._voice, self.settings = (
            transaction,
            github,
            voice,
            settings,
        )

    @property
    def available(self) -> bool:
        return self._voice.ready

    # Creation

    async def create(
        self, owner: UUID, key: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        """Create a review for `key`, or return the one already created with it."""
        record = await self._wait_for_reservation(owner, key, request)
        if record.state != "creating":
            return to_review(record)
        return await self._resolve_and_save(record.id, request, token=token)

    async def _wait_for_reservation(
        self, owner: UUID, key: UUID, request: CreateReview
    ) -> ReviewRecord:
        """Reserve `key`, waiting while another request is still resolving the same key."""
        try:
            async with asyncio.timeout(CREATION_LEASE.total_seconds() + 1):
                while True:
                    record, reserved = await self._reserve(owner, key, request)
                    if reserved or record.state != "creating":
                        return record
                    await asyncio.sleep(CREATION_POLL_SECONDS)
        except TimeoutError:
            raise ReviewError(
                "review_creating", "Review creation is still in progress", 409
            ) from None

    async def _reserve(
        self, owner: UUID, key: UUID, request: CreateReview
    ) -> tuple[ReviewRecord, bool]:
        """Return the live review using `key` (False), or a new placeholder for it (True)."""
        payload = request.model_dump(mode="json")
        async with self._transaction() as tx:
            await tx.reviews.lock_capacity_checks()
            await tx.reviews.interrupt_overdue_calls(owner)
            existing = await tx.reviews.lock_by_idempotency_key(owner, key)
            if existing is not None and existing.expires_at > now():
                if existing.request != payload:
                    raise ReviewError(
                        "idempotency_conflict",
                        "This key was used for a different review target",
                        409,
                    )
                return existing, False
            if existing is not None:
                await tx.reviews.delete(existing)
            await self._check_creation_limits(tx, owner)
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
            return record, True

    async def _check_creation_limits(self, tx: Transaction, owner: UUID) -> None:
        if await tx.reviews.count_unexpired() >= self.settings.session_capacity:
            raise ReviewError("capacity_exceeded", "Review capacity reached", 429, 60)
        everyone, own = await tx.reviews.count_creations_since(owner, now() - CREATION_RATE_WINDOW)
        if (
            everyone >= self.settings.creations_per_minute
            or own >= self.settings.creations_per_owner_per_minute
        ):
            raise ReviewError("rate_limited", "Too many review requests", 429, 60)

    async def _resolve_and_save(
        self, review_id: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        """Pin the GitHub target for a reserved review, or release the reservation on failure."""
        try:
            repo, target, comparison = await self._resolve_target(request, token=token)
            async with self._transaction() as tx:
                record = await tx.reviews.lock(review_id)
                if record is None or record.expires_at <= now():
                    raise ReviewError("session_expired", "Review creation has expired", 410)
                record.repo = repo.model_dump(mode="json")
                record.target = target.model_dump(mode="json")
                record.comparison = comparison.model_dump(mode="json") if comparison else None
                record.state = "ready"
                record.created_at = now()
                record.expires_at = record.created_at + timedelta(
                    seconds=self.settings.session_ttl_seconds
                )
                return to_review(record)
        except (Exception, asyncio.CancelledError):
            await self._release_reservation(review_id)
            raise

    async def _release_reservation(self, review_id: UUID) -> None:
        # If this also fails, the reservation expires on its own after the lease.
        with suppress(Exception):
            async with self._transaction() as tx:
                record = await tx.reviews.lock(review_id)
                if record is not None and record.state == "creating":
                    await tx.reviews.delete(record)

    async def _resolve_target(
        self, request: CreateReview, *, token: SecretStr
    ) -> tuple[Repo, ReviewTarget, Comparison | None]:
        """Pin the head, base and merge base for the request, within a time limit."""
        try:
            async with asyncio.timeout(CREATION_RESOLUTION_SECONDS):
                return await self._fetch_target(request, token=token)
        except TimeoutError:
            raise ReviewError(
                "github_unavailable", "GitHub target resolution timed out", 502
            ) from None

    async def _fetch_target(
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
        repo = Repo(
            owner=owner,
            name=repo_name,
            full_name=metadata.full_name,
            description=metadata.description,
            language=metadata.language,
            default_branch=metadata.default_branch,
            commit_sha=head.commit_sha,
            html_url=f"https://github.com/{metadata.full_name}",
        )
        merge_base = (
            Revision(repo_full_name=metadata.full_name, commit_sha=comparison.merge_base_sha)
            if comparison
            else None
        )
        target = ReviewTarget(
            mode=request.mode,
            head=head,
            base=base,
            merge_base=merge_base,
            pull_request_number=number,
        )
        return repo, target, comparison

    # Reading

    async def list_for_owner(self, owner: UUID) -> list[Review]:
        async with self._transaction() as tx:
            await tx.reviews.interrupt_overdue_calls(owner)
            records = await tx.reviews.list_owned(owner)
        return [to_review(record) for record in records]

    async def get(self, review_id: UUID, owner: UUID) -> Review:
        return to_review(await self._read(review_id, owner))

    async def results(self, review_id: UUID, owner: UUID) -> ReviewResults:
        record = await self._read(review_id, owner)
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

    async def file(
        self, review_id: UUID, owner: UUID, path: str, side: Side, *, token: SecretStr
    ) -> File:
        record = await self._read(review_id, owner)
        revision, pinned_path = self._pinned_location(record, path, side)
        return await self._github.file(revision, pinned_path, token=token)

    async def changes(self, review_id: UUID, owner: UUID, *, token: SecretStr) -> Changes:
        record = await self._read(review_id, owner)
        comparison = stored_comparison(record)
        await self._check_repositories_public(record, token=token)
        return Changes(
            changes=[item.change for item in comparison.files], truncated=comparison.truncated
        )

    async def diff(self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr) -> Diff:
        record = await self._read(review_id, owner)
        path_parts(path)
        diff = next(
            (item for item in stored_comparison(record).files if item.change.path == path), None
        )
        if diff is None:
            raise ReviewError("path_not_found", "File is not in the pinned comparison", 404)
        await self._check_repositories_public(record, token=token)
        return diff

    # Call lifecycle

    async def start(self, review_id: UUID, owner: UUID) -> tuple[Review, RealtimeCredential]:
        """Reserve a call slot, issue a Realtime credential and hold the slot until it expires."""
        review, connect_by = await self._begin_connecting(review_id, owner)
        credential = await self._issue_credential(review, owner)
        connect_until = await self._credential_expiry(review, owner, credential, connect_by)
        async with self._transaction() as tx:
            record = await self._live(tx, review_id, owner, lock=True)
            if is_finished(record):
                raise already_ended()
            record.connect_until = connect_until
            self._set_call_deadlines(record, connect_until)
            return to_review(record), credential

    async def mark_connected(self, review_id: UUID, owner: UUID) -> Review:
        async with self._transaction() as tx:
            record = await self._live(tx, review_id, owner, lock=True)
            if record.state != "active":
                self._check_awaiting_connection(record)
                record.state = "active"
            return to_review(record)

    async def end(self, review_id: UUID, owner: UUID, result: EndReview) -> Review:
        """Store the call's outcome. Ending a finished review again returns it unchanged."""
        async with self._transaction() as tx:
            record = await self._live(tx, review_id, owner, lock=True)
            if not is_finished(record):
                self._finish(record, result)
            return to_review(record)

    async def add_reference(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        """Record code the viewer highlighted, validated against the pinned file."""
        reference = await self._build_reference(review_id, owner, highlight, token=token)
        payload = reference.model_dump(mode="json")
        async with self._transaction() as tx:
            record = await self._live(tx, review_id, owner, lock=True)
            if payload not in record.references:
                if is_finished(record):
                    raise already_ended()
                if len(record.references) >= MAX_REFERENCES:
                    raise ReviewError("capacity_exceeded", "Review reference limit reached", 429)
                record.references = [*record.references, payload]
        return reference

    async def cleanup(self) -> None:
        """Delete expired reviews, interrupt overdue calls and drop old creation counts."""
        async with self._transaction() as tx:
            await tx.reviews.lock_capacity_checks()
            await tx.reviews.delete_expired()
            await tx.reviews.interrupt_overdue_calls()
            await tx.reviews.delete_creations_before(now() - CREATION_RATE_WINDOW)

    async def _begin_connecting(self, review_id: UUID, owner: UUID) -> tuple[Review, datetime]:
        """Move a ready review to connecting, holding a call slot until the latest connect time."""
        async with self._transaction() as tx:
            await tx.reviews.lock_capacity_checks()
            record = await self._live(tx, review_id, owner, lock=True)
            if record.state != "ready":
                raise ReviewError("session_already_started", "Review cannot be started again", 409)
            if not self._voice.ready:
                raise ReviewError(
                    "integration_unavailable", "ElevenLabs Realtime is not configured", 503
                )
            if await tx.reviews.count_reserved_call_slots() >= self.settings.concurrent_reviews:
                raise ReviewError("capacity_exceeded", "All review call slots are in use", 429, 60)
            started_at = now()
            connect_by = started_at + timedelta(
                seconds=ISSUANCE_TIMEOUT_SECONDS + CLIENT_SECRET_TTL_SECONDS
            )
            finalise_by = self._set_call_deadlines(record, connect_by)
            record.state = "connecting"
            record.started_at = started_at
            record.expires_at = max(record.expires_at, finalise_by + RESULT_RETENTION)
            return to_review(record), connect_by

    async def _issue_credential(self, review: Review, owner: UUID) -> RealtimeCredential:
        try:
            async with asyncio.timeout(ISSUANCE_TIMEOUT_SECONDS):
                return await self._voice.create_client_secret(instructions(review), tools(review))
        except asyncio.CancelledError:
            await self._mark_start_failed(review.id, owner)
            raise
        except (NotConfiguredError, TokenRequestError, TimeoutError):
            # Issuance might have succeeded upstream, so the slot stays held until its limit.
            await self._mark_start_failed(review.id, owner)
            raise ReviewError(
                "connection_failed", "Could not start the voice review", 502
            ) from None

    async def _credential_expiry(
        self, review: Review, owner: UUID, credential: RealtimeCredential, connect_by: datetime
    ) -> datetime:
        """Return when the credential stops working, failing the start if that is out of range."""
        try:
            expiry = datetime.fromtimestamp(credential.expires_at, UTC)
        except (ValueError, OverflowError, OSError):
            expiry = None
        if expiry is None or not now() < expiry <= connect_by:
            await self._mark_start_failed(review.id, owner)
            raise ReviewError("connection_failed", "Voice service returned an invalid expiry", 502)
        return expiry

    async def _mark_start_failed(self, review_id: UUID, owner: UUID) -> None:
        async with self._transaction() as tx:
            record = await self._live(tx, review_id, owner, lock=True)
            if not is_finished(record):
                record.state = "failed"
                record.ended_at = now()

    def _set_call_deadlines(self, record: ReviewRecord, connect_by: datetime) -> datetime:
        """Hold the call slot for the maximum call length after connecting, plus a grace period
        to submit results. Returns the finalisation deadline."""
        slot_until = connect_by + timedelta(seconds=self.settings.review_max_duration_seconds)
        finalise_by = slot_until + FINALISATION_GRACE
        record.slot_until, record.finalisation_until = slot_until, finalise_by
        return finalise_by

    @staticmethod
    def _check_awaiting_connection(record: ReviewRecord) -> None:
        if (
            record.state != "connecting"
            or record.connect_until is None
            or record.connect_until <= now()
        ):
            raise ReviewError("invalid_session_state", "Review is not awaiting connection", 409)

    @staticmethod
    def _finish(record: ReviewRecord, result: EndReview) -> None:
        if record.state not in {"connecting", "active"}:
            raise ReviewError("invalid_session_state", "Review has not started", 409)
        if record.state == "active":
            record.slot_until = None
        record.state = result.outcome
        record.ended_at = now()
        record.transcript = [turn.model_dump(mode="json") for turn in result.transcript]
        record.summary = result.summary.model_dump(mode="json") if result.summary else None

    async def _build_reference(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        record = await self._read(review_id, owner)
        revision, pinned_path = self._pinned_location(record, highlight.path, highlight.side)
        file = await self._github.file(revision, pinned_path, token=token)
        start, end = highlight.start_line, highlight.end_line
        if start > end or end > line_count(file.content):
            raise ReviewError("invalid_line_range", "Line range is outside the displayed file", 422)
        anchor = f"#L{start}" if start == end else f"#L{start}-L{end}"
        return FileReference(
            path=file.path,
            side=highlight.side,
            start_line=start,
            end_line=end,
            commit_sha=revision.commit_sha,
            html_url=file.html_url + anchor,
        )

    # Shared helpers

    async def _read(self, review_id: UUID, owner: UUID) -> ReviewRecord:
        """Read the owner's live review without locking it."""
        async with self._transaction() as tx:
            return await self._live(tx, review_id, owner)

    @staticmethod
    async def _live(
        tx: Transaction, review_id: UUID, owner: UUID, *, lock: bool = False
    ) -> ReviewRecord:
        """Return the owner's unexpired review, locking its row when it will be updated."""
        await tx.reviews.interrupt_overdue_calls(owner)
        find = tx.reviews.lock_owned if lock else tx.reviews.find_owned
        record = await find(review_id, owner)
        if record is None:
            raise ReviewError("review_not_found", "Review not found", 404)
        if record.expires_at <= now():
            raise ReviewError("session_expired", "Review session has expired", 410)
        return record

    @staticmethod
    def _pinned_location(record: ReviewRecord, path: str, side: Side) -> tuple[Revision, str]:
        """Return the pinned revision for `side`, and the old path when the file was renamed."""
        path_parts(path)
        target = ReviewTarget.model_validate(record.target)
        if side == "head":
            return target.head, path
        if target.merge_base is None:
            raise ReviewError("comparison_unavailable", "This review has no before revision", 409)
        change = next(
            (item.change for item in stored_comparison(record).files if item.change.path == path),
            None,
        )
        return target.merge_base, (change.previous_path or path) if change else path

    async def _check_repositories_public(self, record: ReviewRecord, *, token: SecretStr) -> None:
        target = ReviewTarget.model_validate(record.target)
        repositories = {target.head.repo_full_name}
        if target.base:
            repositories.add(target.base.repo_full_name)
        await asyncio.gather(*(self._github.repository(name, token=token) for name in repositories))
