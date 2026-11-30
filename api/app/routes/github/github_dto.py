from pydantic import BaseModel

from app.integrations.github.github_models import BranchChoice, PullRequestChoice, RepositoryChoice


class RepositoriesResponse(BaseModel):
    repos: list[RepositoryChoice]
    truncated: bool
    install_url: str | None


class BranchesResponse(BaseModel):
    branches: list[BranchChoice]
    truncated: bool


class PullRequestsResponse(BaseModel):
    pull_requests: list[PullRequestChoice]
    truncated: bool
