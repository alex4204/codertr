from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    TypeAdapter,
    field_validator,
)

from app.integrations.github.github_models import CommitSha, Comparison, Repo, Revision, Side

ReviewState = Literal["ready", "connecting", "active", "completed", "interrupted", "failed"]
ReviewMode = Literal["repo", "branch", "pull_request"]
SummaryStatus = Literal["pending", "available", "unavailable"]
FINISHED_STATES: frozenset[ReviewState] = frozenset({"completed", "interrupted", "failed"})
# Bounds on a submitted transcript, well above what a call can produce.
MAX_TRANSCRIPT_TURNS = 300
MAX_TRANSCRIPT_CHARS = 100_000
# The latest a turn can be, in seconds into the call: two hours plus a margin, above any call
# length the API allows.
MAX_TURN_SECONDS = 7500


def reject_null_byte(value: str) -> str:
    # PostgreSQL JSONB cannot store a NUL character, even inside a JSON string.
    if "\x00" in value:
        raise ValueError("Text must not contain a null character")
    return value


ReviewUrl = Annotated[str, StringConstraints(max_length=2048), AfterValidator(reject_null_byte)]
BranchName = Annotated[str, StringConstraints(min_length=1, max_length=255)]
ReviewPath = Annotated[str, StringConstraints(min_length=1, max_length=1024)]
ResultText = Annotated[
    str, StringConstraints(min_length=1, max_length=4000), AfterValidator(reject_null_byte)
]
SummaryItem = Annotated[
    str, StringConstraints(min_length=1, max_length=1000), AfterValidator(reject_null_byte)
]


class ReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class RepoRequest(ReviewRequest):
    mode: Literal["repo"]
    repo_url: ReviewUrl


class BranchRequest(ReviewRequest):
    mode: Literal["branch"]
    repo_url: ReviewUrl
    head_branch: BranchName
    base_branch: BranchName | None = None

    @field_validator("head_branch", "base_branch")
    @classmethod
    def validate_branch(cls, branch: str | None) -> str | None:
        if branch is not None and (
            any(part in {"", ".", ".."} for part in branch.split("/"))
            or any(ord(char) < 33 or ord(char) == 127 or char in "\\~^:?*[" for char in branch)
        ):
            raise ValueError("Use an exact GitHub branch name")
        return branch


class PullRequestTarget(ReviewRequest):
    mode: Literal["pull_request"]
    pull_request_url: ReviewUrl


CreateReview = Annotated[
    RepoRequest | BranchRequest | PullRequestTarget, Field(discriminator="mode")
]


class ReviewTarget(BaseModel):
    mode: ReviewMode
    head: Revision
    base: Revision | None = None
    merge_base: Revision | None = None
    pull_request_number: int | None = None


class PinnedCode(BaseModel):
    """What every code read uses: the pinned revisions and, for comparisons, the stored diff."""

    target: ReviewTarget
    comparison: Comparison | None


class Review(BaseModel):
    id: UUID
    repo: Repo
    target: ReviewTarget
    state: ReviewState
    created_at: datetime
    started_at: datetime | None
    ended_at: datetime | None


class TranscriptTurn(BaseModel):
    """A spoken turn, or a short label for a reviewer tool call (`tool`), in call order."""

    model_config = ConfigDict(extra="forbid")

    role: Literal["agent", "user", "tool"]
    message: ResultText
    time_in_call_seconds: float = Field(ge=0, le=MAX_TURN_SECONDS, allow_inf_nan=False)


# Reads a stored transcript back into turns.
TRANSCRIPT = TypeAdapter(list[TranscriptTurn])


class Summary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    overview: ResultText
    topics: list[SummaryItem] = Field(max_length=10)
    suggestions: list[SummaryItem] = Field(max_length=10)
    open_questions: list[SummaryItem] = Field(max_length=10)


class EndReview(BaseModel):
    model_config = ConfigDict(extra="forbid")

    outcome: Literal["completed", "interrupted"]
    transcript: list[TranscriptTurn] = Field(max_length=MAX_TRANSCRIPT_TURNS)

    @field_validator("transcript")
    @classmethod
    def bound_transcript(cls, transcript: list[TranscriptTurn]) -> list[TranscriptTurn]:
        if sum(len(turn.message) for turn in transcript) > MAX_TRANSCRIPT_CHARS:
            raise ValueError("Transcript exceeds the character limit")
        return transcript


class Highlight(BaseModel):
    model_config = ConfigDict(extra="forbid")

    path: ReviewPath
    side: Side = "head"
    start_line: int = Field(strict=True, ge=1)
    end_line: int = Field(strict=True, ge=1)


class FileReference(Highlight):
    commit_sha: CommitSha
    html_url: str


class ReviewResults(BaseModel):
    review_id: UUID
    state: ReviewState
    transcript: list[TranscriptTurn]
    summary: Summary | None
    summary_status: SummaryStatus
    files_discussed: list[FileReference]
    final: bool
