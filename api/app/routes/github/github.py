from typing import Annotated

from fastapi import APIRouter, Path

from app.dependencies import RepositoryServiceDependency
from app.middleware.guards.auth import CurrentIdentity
from app.routes.github.github_dto import (
    BranchesResponse,
    PullRequestsResponse,
    RepositoriesResponse,
)
from app.utils.responses import ErrorResponse, SuccessResponse

# The GitHub client validates the names; this only bounds them.
NamePart = Annotated[str, Path(min_length=1, max_length=100)]

router = APIRouter(
    prefix="/github",
    tags=["github"],
    responses={status: {"model": ErrorResponse} for status in (404, 429, 502)},
)


@router.get("/repos")
async def list_repositories(
    repositories: RepositoryServiceDependency, identity: CurrentIdentity
) -> SuccessResponse[RepositoriesResponse]:
    repos, truncated = await repositories.list_repositories(token=identity.github_token)
    return SuccessResponse(
        data=RepositoriesResponse(
            repos=repos, truncated=truncated, install_url=repositories.install_url
        )
    )


@router.get("/repos/{owner}/{repo}/branches")
async def list_branches(
    repositories: RepositoryServiceDependency,
    owner: NamePart,
    repo: NamePart,
    identity: CurrentIdentity,
) -> SuccessResponse[BranchesResponse]:
    branches, truncated = await repositories.list_branches(
        f"{owner}/{repo}", token=identity.github_token
    )
    return SuccessResponse(data=BranchesResponse(branches=branches, truncated=truncated))


@router.get("/repos/{owner}/{repo}/pulls")
async def list_pull_requests(
    repositories: RepositoryServiceDependency,
    owner: NamePart,
    repo: NamePart,
    identity: CurrentIdentity,
) -> SuccessResponse[PullRequestsResponse]:
    pulls, truncated = await repositories.list_pull_requests(
        f"{owner}/{repo}", token=identity.github_token
    )
    return SuccessResponse(data=PullRequestsResponse(pull_requests=pulls, truncated=truncated))
