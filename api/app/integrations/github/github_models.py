"""What the GitHub client returns. These shapes are also part of the review API contract."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

CommitSha = Annotated[str, StringConstraints(pattern=r"^[a-fA-F0-9]{40}$")]
Side = Literal["head", "before"]


class Revision(BaseModel):
    repo_full_name: str
    commit_sha: CommitSha


class Repo(BaseModel):
    owner: str
    name: str
    full_name: str
    description: str | None
    language: str | None
    default_branch: str
    commit_sha: CommitSha
    html_url: str


class RepositoryChoice(BaseModel):
    """A repository the user can review through the GitHub App."""

    full_name: str
    owner: str
    name: str
    private: bool
    default_branch: str
    html_url: str
    pushed_at: datetime | None


class BranchChoice(BaseModel):
    name: str


class PullRequestChoice(BaseModel):
    number: int
    title: str
    state: Literal["open", "closed", "merged"]
    head_ref: str
    base_ref: str
    html_url: str


class TreeEntry(BaseModel):
    path: str
    type: Literal["file", "dir"]
    size: int | None = None


class TreeListing(BaseModel):
    entries: list[TreeEntry]
    truncated: bool


class File(BaseModel):
    path: str
    size: int
    language: str | None
    content: str
    truncated: bool
    html_url: str


class SearchMatch(BaseModel):
    path: str
    fragments: list[str]
    html_url: str


class ChangedFile(BaseModel):
    path: str
    previous_path: str | None = None
    status: str
    additions: int
    deletions: int


class Changes(BaseModel):
    changes: list[ChangedFile]
    truncated: bool


class Diff(BaseModel):
    change: ChangedFile
    patch: str | None
    patch_status: Literal["available", "truncated", "unavailable"]


class Comparison(BaseModel):
    merge_base_sha: CommitSha
    files: list[Diff]
    truncated: bool


class PinnedTarget(BaseModel):
    """A repository with the revisions and comparison a review is pinned to."""

    repo: Repo
    head: Revision
    base: Revision | None
    merge_base: Revision | None
    comparison: Comparison | None
    pull_request_number: int | None
