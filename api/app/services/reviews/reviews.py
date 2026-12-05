import asyncio
from datetime import UTC, datetime
from uuid import UUID, uuid4

from pydantic import SecretStr

from app.integrations.github.github import GitHub, parse_github_url
from app.integrations.github.github_models import (
    BranchChoice,
    Comparison,
    PinnedTarget,
    PullRequestChoice,
    Repo,
    RepositoryChoice,
)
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
from app.utils.text_match import best_matches, match_rank
from app.utils.transaction import Transaction, TransactionFactory

GITHUB_RESOLUTION_SECONDS = 25
MAX_REVIEWS_PER_USER = 30
# Most search results the repository picker returns.
MAX_MATCHES = 100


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


def _pull_request_rank(pull: PullRequestChoice, query: str) -> int | None:
    """An exact number (`12` or `#12`) ranks first; otherwise the title is matched."""
    number = query.removeprefix("#")
    if number.isascii() and number.isdigit() and int(number) == pull.number:
        return 0
    return match_rank(pull.title, query)


class ReviewService:
    """Choosing what to review on GitHub, then creating, reading and deleting reviews.

    The voice and code services read reviews here."""

    def __init__(
        self, *, transaction: TransactionFactory, github: GitHub, github_app_slug: str | None
    ) -> None:
        self._transaction = transaction
        self._github = github
        self._github_app_slug = github_app_slug

    @property
    def install_url(self) -> str | None:
        """Where users install the GitHub App or change which repositories it can read."""
        slug = self._github_app_slug
        return f"https://github.com/apps/{slug}/installations/new" if slug else None

    async def list_repositories(self, *, token: SecretStr) -> tuple[list[RepositoryChoice], bool]:
        return await self._github.installed_repositories(token=token)

    async def list_branches(
        self, full_name: str, *, query: str | None = None, token: SecretStr
    ) -> tuple[list[BranchChoice], bool]:
        """The first page of branches, or with `query` the best matches among all of them."""
        query = (query or "").strip()
        if not query:
            return await self._github.branches(full_name, token=token)
        branches, pages_left = await self._github.every_branch(full_name, token=token)
        matches, more = best_matches(
            branches, lambda branch: match_rank(branch.name, query), MAX_MATCHES
        )
        return matches, more or pages_left

    async def list_pull_requests(
        self, full_name: str, *, query: str | None = None, token: SecretStr
    ) -> tuple[list[PullRequestChoice], bool]:
        """The first page of open pull requests, or with `query` the best matches among all."""
        query = (query or "").strip()
        if not query:
            return await self._github.open_pull_requests(full_name, token=token)
        pulls, pages_left = await self._github.every_open_pull_request(full_name, token=token)
        matches, more = best_matches(
            pulls, lambda pull: _pull_request_rank(pull, query), MAX_MATCHES
        )
        return matches, more or pages_left

    async def resolve_link(
        self, url: str, *, token: SecretStr
    ) -> tuple[RepositoryChoice, PullRequestChoice | None]:
        """The repository behind a pasted link, and its pull request for a pull request link.

        Parsing and access follow create_review, so a resolved link can be reviewed."""
        full_name, number = parse_github_url(url, pull="/pull/" in url)
        repository = await self._github.repository_choice(full_name, token=token)
        if number is None:
            return repository, None
        return repository, await self._github.pull_request_choice(full_name, number, token=token)

    async def create_review(
        self, owner: UUID, request: CreateReview, *, token: SecretStr
    ) -> Review:
        """Pin the request's target on GitHub, then save it as the owner's new review.

        Each owner keeps at most MAX_REVIEWS_PER_USER reviews. The count is checked before the
        GitHub calls, and again under a lock when saving, so overlapping requests cannot pass it."""
        async with self._transaction() as tx:
            await self._check_review_limit(tx, owner)
        try:
            async with asyncio.timeout(GITHUB_RESOLUTION_SECONDS):
                pinned = await self._resolve_on_github(request, token=token)
        except TimeoutError:
            raise AppError(
                "github_unavailable", "GitHub took too long to respond. Please try again.", 502
            ) from None
        target = ReviewTarget(
            mode=request.mode,
            head=pinned.head,
            base=pinned.base,
            merge_base=pinned.merge_base,
            pull_request_number=pinned.pull_request_number,
        )
        record = ReviewRecord(
            id=uuid4(),
            user_id=owner,
            repo=pinned.repo.model_dump(mode="json"),
            target=target.model_dump(mode="json"),
            comparison=pinned.comparison.model_dump(mode="json") if pinned.comparison else None,
            created_at=datetime.now(UTC),
        )
        async with self._transaction() as tx:
            await tx.reviews.lock_owner(owner)
            await self._check_review_limit(tx, owner)
            tx.reviews.add(record)
        return to_review(record, None)

    async def list_reviews(
        self, owner: UUID, *, limit: int, offset: int
    ) -> tuple[list[Review], int]:
        """A page of the owner's reviews, newest first, with how many they have in total."""
        async with self._transaction() as tx:
            rows = await tx.reviews.list_owned(owner, limit=limit, offset=offset)
            total = await tx.reviews.count_owned(owner)
        return [to_review(record, call) for record, call in rows], total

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
                raise AppError(
                    "review_in_progress", "End the call before deleting this review.", 409
                )
            await tx.reviews.delete(record)

    async def _check_review_limit(self, tx: Transaction, owner: UUID) -> None:
        if await tx.reviews.count_owned(owner) >= MAX_REVIEWS_PER_USER:
            raise AppError(
                "review_limit_reached",
                f"You can keep up to {MAX_REVIEWS_PER_USER} reviews. Delete one to start another.",
                409,
            )

    async def _find(
        self, tx: Transaction, review_id: UUID, owner: UUID, *, lock: bool
    ) -> ReviewWithCall:
        found = await tx.reviews.find_owned(review_id, owner, lock=lock)
        if found is None:
            raise AppError("review_not_found", "Review not found.", 404)
        return found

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
