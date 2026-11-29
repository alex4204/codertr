import asyncio
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from uuid import UUID

from pydantic import SecretStr, TypeAdapter
from sqlalchemy import func, select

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
from app.services.reviews.reviews_records import ReviewRecord
from app.services.reviews.reviews_store import CREATION_LEASE_SECONDS, ReviewStore

ISSUANCE_TIMEOUT_SECONDS = 10
FINALISATION_GRACE_SECONDS = 30
MAX_REFERENCES = 100
CREATION_RESOLUTION_SECONDS = 25
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])
REFERENCES = TypeAdapter(list[FileReference])


class ReviewService:
    def __init__(
        self, github: GitHub, voice: ElevenLabsRealtime, store: ReviewStore, settings: Settings
    ) -> None:
        self._github, self._voice, self.store, self.settings = github, voice, store, settings

    @property
    def available(self) -> bool:
        return self._voice.ready

    @staticmethod
    def _now() -> datetime:
        return datetime.now(UTC)

    async def create(
        self, owner: UUID, key: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        try:
            async with asyncio.timeout(CREATION_LEASE_SECONDS + 1):
                while True:
                    session, reserved = await self.store.reserve_creation(
                        owner, key, request, self.settings
                    )
                    if reserved:
                        break
                    if session.state != "creating":
                        return session.as_review()
                    # Another request is resolving this key. Wait without a DB connection.
                    await asyncio.sleep(0.2)
        except TimeoutError:
            raise ReviewError(
                "review_creating", "Review creation is still in progress", 409
            ) from None
        return await self._create(session.id, request, token=token)

    async def _create(self, review_id: UUID, request: CreateReview, *, token: SecretStr) -> Review:
        try:
            try:
                async with asyncio.timeout(CREATION_RESOLUTION_SECONDS):
                    repo, target, comparison = await self._resolve(request, token=token)
            except TimeoutError:
                raise ReviewError(
                    "github_unavailable", "GitHub target resolution timed out", 502
                ) from None
            async with self.store.transaction() as db:
                session = await db.get(ReviewRecord, review_id, with_for_update=True)
                now = self._now()
                if session is None or session.expires_at <= now:
                    raise ReviewError("session_expired", "Review creation has expired", 410)
                session.repo = repo.model_dump(mode="json")
                session.target = target.model_dump(mode="json")
                session.comparison = comparison.model_dump(mode="json") if comparison else None
                session.state = "ready"
                session.created_at = now
                session.expires_at = now + timedelta(seconds=self.settings.session_ttl_seconds)
                return session.as_review()
        except (Exception, asyncio.CancelledError):
            # A crashed worker leaves the same reservation to expire automatically.
            with suppress(ReviewError):
                async with self.store.transaction() as db:
                    session = await db.get(ReviewRecord, review_id, with_for_update=True)
                    if session is not None and session.state == "creating":
                        await db.delete(session)
            raise

    async def _resolve(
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
        records = await self.store.list_for_owner(owner, now)
        # Project timeouts on the detached snapshots so listing is read-only.
        for record in records:
            self.store.expire_call(record, now)
        return [record.as_review() for record in records]

    async def get(self, review_id: UUID, owner: UUID) -> Review:
        async with self.store.owned(review_id, owner) as (_, session):
            return session.as_review()

    async def start(self, review_id: UUID, owner: UUID) -> tuple[Review, RealtimeCredential]:
        async with self.store.owned(review_id, owner, admit=True) as (db, session):
            if session.state != "ready":
                raise ReviewError("session_already_started", "Review cannot be started again", 409)
            if not self._voice.ready:
                raise ReviewError(
                    "integration_unavailable", "ElevenLabs Realtime is not configured", 503
                )
            now = self._now()
            reserved = await db.scalar(
                select(func.count()).select_from(ReviewRecord).where(ReviewRecord.slot_until > now)
            )
            if reserved is not None and reserved >= self.settings.concurrent_reviews:
                raise ReviewError("capacity_exceeded", "All review call slots are in use", 429, 60)
            latest_connect = now + timedelta(
                seconds=ISSUANCE_TIMEOUT_SECONDS + CLIENT_SECRET_TTL_SECONDS
            )
            session.slot_until = latest_connect + timedelta(
                seconds=self.settings.review_max_duration_seconds
            )
            session.finalisation_until = session.slot_until + timedelta(
                seconds=FINALISATION_GRACE_SECONDS
            )
            session.state = "connecting"
            session.started_at = now
            session.expires_at = max(
                session.expires_at, session.finalisation_until + timedelta(minutes=5)
            )
            review = session.as_review()
        try:
            async with asyncio.timeout(ISSUANCE_TIMEOUT_SECONDS):
                credential = await self._voice.create_client_secret(
                    instructions(review), tools(review)
                )
        except (NotConfiguredError, TokenRequestError, TimeoutError, asyncio.CancelledError) as exc:
            await self._fail_start(review_id, owner)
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
            await self._fail_start(review_id, owner)
            raise ReviewError(
                "connection_failed", "Voice service returned an invalid expiry", 502
            ) from None
        async with self.store.owned(review_id, owner) as (_, session):
            if session.terminal:
                raise ReviewError("invalid_session_state", "Review has already ended", 409)
            session.connect_until = connect_until
            session.slot_until = connect_until + timedelta(
                seconds=self.settings.review_max_duration_seconds
            )
            session.finalisation_until = session.slot_until + timedelta(
                seconds=FINALISATION_GRACE_SECONDS
            )
            return session.as_review(), credential

    async def _fail_start(self, review_id: UUID, owner: UUID) -> None:
        async with self.store.owned(review_id, owner) as (_, session):
            if not session.terminal:
                session.state = "failed"
                session.ended_at = self._now()

    async def connected(self, review_id: UUID, owner: UUID) -> Review:
        async with self.store.owned(review_id, owner) as (_, session):
            if session.state == "active":
                return session.as_review()
            now = self._now()
            if (
                session.state != "connecting"
                or session.connect_until is None
                or session.connect_until <= now
            ):
                raise ReviewError("invalid_session_state", "Review is not awaiting connection", 409)
            session.state = "active"
            return session.as_review()

    async def end(self, review_id: UUID, owner: UUID, result: EndReview) -> Review:
        async with self.store.owned(review_id, owner) as (_, session):
            if session.terminal:
                return session.as_review()
            if session.state not in {"connecting", "active"}:
                raise ReviewError("invalid_session_state", "Review has not started", 409)
            if session.state == "active":
                session.slot_until = None
            session.state = result.outcome
            session.ended_at = self._now()
            session.transcript = [turn.model_dump(mode="json") for turn in result.transcript]
            session.summary = result.summary.model_dump(mode="json") if result.summary else None
            return session.as_review()

    async def results(self, review_id: UUID, owner: UUID) -> ReviewResults:
        async with self.store.owned(review_id, owner) as (_, session):
            status: SummaryStatus = "pending"
            if session.terminal:
                status = "available" if session.summary is not None else "unavailable"
            return ReviewResults(
                review_id=review_id,
                state=session.as_review().state,
                transcript=TRANSCRIPT.validate_python(session.transcript),
                summary=Summary.model_validate(session.summary) if session.summary else None,
                summary_status=status,
                files_discussed=REFERENCES.validate_python(session.references),
                final=session.terminal,
                expires_at=session.expires_at,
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

    def _comparison(self, session: ReviewRecord) -> Comparison:
        if session.comparison is None:
            raise ReviewError("comparison_unavailable", "This review has no comparison", 409)
        return Comparison.model_validate(session.comparison)

    async def changes(self, review_id: UUID, owner: UUID, *, token: SecretStr) -> Changes:
        async with self.store.owned(review_id, owner) as (_, session):
            target = ReviewTarget.model_validate(session.target)
            comparison = self._comparison(session)
        await self._check_public_comparison(target, token=token)
        return Changes(
            changes=[item.change for item in comparison.files], truncated=comparison.truncated
        )

    async def diff(self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr) -> Diff:
        async with self.store.owned(review_id, owner) as (_, session):
            target = ReviewTarget.model_validate(session.target)
            comparison = self._comparison(session)
        path_parts(path)
        for item in comparison.files:
            if item.change.path == path:
                await self._check_public_comparison(target, token=token)
                return item
        raise ReviewError("path_not_found", "File is not in the pinned comparison", 404)

    async def _check_public_comparison(self, target: ReviewTarget, *, token: SecretStr) -> None:
        repositories = {target.head.repo_full_name}
        if target.base:
            repositories.add(target.base.repo_full_name)
        await asyncio.gather(*(self._github.repository(name, token=token) for name in repositories))

    def _file_location(self, session: ReviewRecord, path: str, side: Side) -> tuple[Revision, str]:
        target = ReviewTarget.model_validate(session.target)
        if side == "head":
            return target.head, path
        before = target.merge_base
        if before is None:
            raise ReviewError("comparison_unavailable", "This review has no before revision", 409)
        change = next(
            (item.change for item in self._comparison(session).files if item.change.path == path),
            None,
        )
        return before, (change.previous_path or path) if change else path

    async def file(
        self, review_id: UUID, owner: UUID, path: str, side: Side, *, token: SecretStr
    ) -> File:
        async with self.store.owned(review_id, owner) as (_, session):
            revision, resolved = self._file_location(session, path, side)
        path_parts(path)
        return await self._github.file(revision, resolved, token=token)

    async def reference(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        async with self.store.owned(review_id, owner) as (_, session):
            revision, resolved = self._file_location(session, highlight.path, highlight.side)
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
        async with self.store.owned(review_id, owner) as (_, session):
            if payload in session.references:
                return reference
            if session.terminal:
                raise ReviewError("invalid_session_state", "Review has already ended", 409)
            if len(session.references) >= MAX_REFERENCES:
                raise ReviewError("capacity_exceeded", "Review reference limit reached", 429)
            session.references = [*session.references, payload]
        return reference

    async def cleanup(self) -> None:
        await self.store.cleanup(self._now())
