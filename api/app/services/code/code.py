import asyncio
from uuid import UUID

from pydantic import SecretStr

from app.integrations.github.github import GitHub, path_parts
from app.integrations.github.github_models import (
    Changes,
    Comparison,
    Diff,
    File,
    Revision,
    SearchMatch,
    Side,
    TreeListing,
)
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import FileReference, Highlight, PinnedCode
from app.utils.errors import AppError


def _require_comparison(code: PinnedCode) -> Comparison:
    if code.comparison is None:
        raise AppError("comparison_unavailable", "This review has no comparison", 409)
    return code.comparison


def _locate_file(code: PinnedCode, path: str, side: Side) -> tuple[Revision, str]:
    """Return the pinned revision for `side`, and the old path when the file was renamed."""
    path_parts(path)
    if side == "head":
        return code.target.head, path
    if code.target.merge_base is None:
        raise AppError("comparison_unavailable", "This review has no before revision", 409)
    changes = _require_comparison(code).files
    change = next((f.change for f in changes if f.change.path == path), None)
    return code.target.merge_base, (change.previous_path or path) if change else path


def _line_count(content: str) -> int:
    return content.count("\n") + int(bool(content) and not content.endswith("\n"))


class CodeService:
    """Browsing a review's code at its pinned revisions."""

    def __init__(self, *, review_service: ReviewService, github: GitHub) -> None:
        self._review_service = review_service
        self._github = github

    async def list_directory(
        self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr
    ) -> TreeListing:
        code = await self._review_service.get_pinned_code(review_id, owner)
        return await self._github.tree(code.target.head, path, token=token)

    async def search_code(
        self, review_id: UUID, owner: UUID, query: str, *, token: SecretStr
    ) -> list[SearchMatch]:
        code = await self._review_service.get_pinned_code(review_id, owner)
        return await self._github.search(code.target.head, query, token=token)

    async def read_file(
        self, review_id: UUID, owner: UUID, path: str, side: Side, *, token: SecretStr
    ) -> File:
        code = await self._review_service.get_pinned_code(review_id, owner)
        revision, pinned_path = _locate_file(code, path, side)
        return await self._github.file(revision, pinned_path, token=token)

    async def list_changes(self, review_id: UUID, owner: UUID, *, token: SecretStr) -> Changes:
        code = await self._review_service.get_pinned_code(review_id, owner)
        comparison = _require_comparison(code)
        await self._ensure_repositories_still_readable(code, token=token)
        return Changes(changes=[f.change for f in comparison.files], truncated=comparison.truncated)

    async def read_diff(self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr) -> Diff:
        code = await self._review_service.get_pinned_code(review_id, owner)
        path_parts(path)
        diff = next((f for f in _require_comparison(code).files if f.change.path == path), None)
        if diff is None:
            raise AppError("path_not_found", "File is not in the pinned comparison", 404)
        await self._ensure_repositories_still_readable(code, token=token)
        return diff

    async def link_lines(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        """Check a highlighted line range against the pinned file and link to it on GitHub."""
        code = await self._review_service.get_pinned_code(review_id, owner)
        revision, path = _locate_file(code, highlight.path, highlight.side)
        file = await self._github.file(revision, path, token=token)
        start, end = highlight.start_line, highlight.end_line
        if start > end or end > _line_count(file.content):
            raise AppError("invalid_line_range", "Line range is outside the displayed file", 422)
        anchor = f"#L{start}" if start == end else f"#L{start}-L{end}"
        return FileReference(
            path=file.path,
            side=highlight.side,
            start_line=start,
            end_line=end,
            commit_sha=revision.commit_sha,
            html_url=file.html_url + anchor,
        )

    async def _ensure_repositories_still_readable(
        self, code: PinnedCode, *, token: SecretStr
    ) -> None:
        """Stored diffs skip GitHub, so check the user can still read their repositories."""
        names = {code.target.head.repo_full_name}
        if code.target.base:
            names.add(code.target.base.repo_full_name)
        await asyncio.gather(*(self._github.repository(name, token=token) for name in names))
