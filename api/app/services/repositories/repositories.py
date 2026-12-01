from pydantic import SecretStr

from app.config import Settings
from app.integrations.github.github import GitHub, parse_github_url
from app.integrations.github.github_models import BranchChoice, PullRequestChoice, RepositoryChoice
from app.utils.text_match import best_matches, match_rank

MAX_MATCHES = 100


def _pull_request_rank(pull: PullRequestChoice, query: str) -> int | None:
    """An exact number (`12` or `#12`) ranks first; otherwise the title is matched."""
    number = query.removeprefix("#")
    if number.isascii() and number.isdigit() and int(number) == pull.number:
        return 0
    return match_rank(pull.title, query)


class RepositoryService:
    """The user's GitHub repositories, branches and pull requests, for picking a target."""

    def __init__(self, *, github: GitHub, settings: Settings) -> None:
        self._github = github
        self._settings = settings

    @property
    def install_url(self) -> str | None:
        """Where users install the GitHub App or change which repositories it can read."""
        slug = self._settings.github_app_slug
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

        Parsing and access follow review creation, so a resolved link can be reviewed."""
        full_name, number = parse_github_url(url, pull="/pull/" in url)
        repository = await self._github.repository_choice(full_name, token=token)
        if number is None:
            return repository, None
        return repository, await self._github.pull_request_choice(full_name, number, token=token)
