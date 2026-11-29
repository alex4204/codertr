from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

CommitSha = Annotated[str, StringConstraints(pattern=r"^[a-fA-F0-9]{40}$")]
Side = Literal["head", "before"]


class GitHubError(RuntimeError):
    def __init__(
        self, code: str, message: str, status: int, retry_after: int | None = None
    ) -> None:
        super().__init__(message)
        self.code, self.status, self.retry_after = code, status, retry_after


class PublicRepository(BaseModel):
    id: int
    full_name: str
    private: bool
    visibility: str | None = None
    description: str | None = None
    language: str | None = None
    default_branch: str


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


class GitObject(BaseModel):
    sha: CommitSha


class GitCommit(BaseModel):
    tree: GitObject


class Branch(BaseModel):
    commit: GitObject


class PullSide(GitObject):
    repo: PublicRepository | None


class PullRequest(BaseModel):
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
    private: bool


class GitSearchItem(BaseModel):
    path: str
    sha: CommitSha
    repository: SearchRepository
    text_matches: list[SearchFragment] = Field(default_factory=list)


class GitSearch(BaseModel):
    items: list[GitSearchItem]
