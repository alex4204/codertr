from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.dependencies import RepositoryServiceDependency
from app.middleware.guards.auth import CurrentIdentity
from app.routes.github.github_dto import (
    BranchesResponse,
    PullRequestsResponse,
    RepositoriesResponse,
    ResolveResponse,
)
from app.utils.responses import ErrorResponse, SuccessResponse

# The GitHub client validates the names; this only bounds them.
NamePart = Annotated[str, Path(min_length=1, max_length=100)]
SearchQuery = Annotated[str | None, Query(min_length=1, max_length=100)]

router = APIRouter(
    prefix="/github",
    tags=["github"],
    responses={status: {"model": ErrorResponse} for status in (404, 422, 429, 502)},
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
    query: SearchQuery = None,
) -> SuccessResponse[BranchesResponse]:
    branches, truncated = await repositories.list_branches(
        f"{owner}/{repo}", query=query, token=identity.github_token
    )
    return SuccessResponse(data=BranchesResponse(branches=branches, truncated=truncated))


@router.get("/repos/{owner}/{repo}/pulls")
async def list_pull_requests(
    repositories: RepositoryServiceDependency,
    owner: NamePart,
    repo: NamePart,
    identity: CurrentIdentity,
    query: SearchQuery = None,
) -> SuccessResponse[PullRequestsResponse]:
    pulls, truncated = await repositories.list_pull_requests(
        f"{owner}/{repo}", query=query, token=identity.github_token
    )
    return SuccessResponse(data=PullRequestsResponse(pull_requests=pulls, truncated=truncated))


@router.get("/resolve")
async def resolve(
    repositories: RepositoryServiceDependency,
    url: Annotated[str, Query(min_length=1, max_length=2048)],
    identity: CurrentIdentity,
) -> SuccessResponse[ResolveResponse]:
    repository, pull_request = await repositories.resolve_link(url, token=identity.github_token)
    return SuccessResponse(data=ResolveResponse(repository=repository, pull_request=pull_request))
