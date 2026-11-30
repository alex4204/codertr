from pydantic import SecretStr

from app.config import Settings
from app.integrations.github.github import GitHub
from app.integrations.github.github_models import BranchChoice, PullRequestChoice, RepositoryChoice


class RepositoryService:
    """The user's GitHub repositories, branches and open pull requests, for picking a target."""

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
        self, full_name: str, *, token: SecretStr
    ) -> tuple[list[BranchChoice], bool]:
        return await self._github.branches(full_name, token=token)

    async def list_pull_requests(
        self, full_name: str, *, token: SecretStr
    ) -> tuple[list[PullRequestChoice], bool]:
        return await self._github.open_pull_requests(full_name, token=token)
