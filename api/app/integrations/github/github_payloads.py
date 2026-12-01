"""Raw GitHub REST payloads. Only the GitHub client reads these; nothing outside it should."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, RootModel

from app.integrations.github.github_models import CommitSha


class GitRepository(BaseModel):
    id: int
    full_name: str
    private: bool
    description: str | None = None
    language: str | None = None
    default_branch: str
    pushed_at: datetime | None = None


class Installation(BaseModel):
    id: int


class Installations(BaseModel):
    total_count: int
    installations: list[Installation]


class InstallationRepositories(BaseModel):
    total_count: int
    repositories: list[GitRepository]


class BranchName(BaseModel):
    name: str


class BranchNames(RootModel[list[BranchName]]):
    pass


class PullRef(BaseModel):
    ref: str


class OpenPullRequest(BaseModel):
    number: int
    title: str
    html_url: str
    head: PullRef
    base: PullRef


class OpenPullRequests(RootModel[list[OpenPullRequest]]):
    pass


class GitObject(BaseModel):
    sha: CommitSha


class GitCommit(BaseModel):
    tree: GitObject


class Branch(BaseModel):
    commit: GitObject


class PullSide(GitObject):
    ref: str
    repo: GitRepository | None


class PullRequest(BaseModel):
    number: int
    title: str
    html_url: str
    state: Literal["open", "closed"]
    merged_at: datetime | None = None
    base: PullSide
    head: PullSide


class GitTreeEntry(GitObject):
    path: str
    mode: str
    type: str
    size: int | None = None


class GitTree(BaseModel):
    tree: list[GitTreeEntry]
    truncated: bool


class GitBlob(BaseModel):
    size: int = Field(ge=0)
    encoding: Literal["base64"]
    content: str


class GitChangedFile(BaseModel):
    filename: str
    previous_filename: str | None = None
    status: str
    additions: int = Field(ge=0)
    deletions: int = Field(ge=0)
    patch: str | None = None


class GitComparison(BaseModel):
    merge_base_commit: GitObject
    files: list[GitChangedFile]


class SearchFragment(BaseModel):
    fragment: str


class SearchRepository(BaseModel):
    full_name: str


class GitSearchItem(BaseModel):
    path: str
    sha: CommitSha
    repository: SearchRepository
    text_matches: list[SearchFragment] = Field(default_factory=list)


class GitSearch(BaseModel):
    items: list[GitSearchItem]
