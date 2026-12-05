import asyncio
from collections.abc import Awaitable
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
from app.services.code.code_models import RepositoryOverview
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import FileReference, Highlight, PinnedCode
from app.utils.errors import AppError

# Root files that describe a project's stack, in the order to prefer them.
MANIFESTS = (
    "package.json",
    "pyproject.toml",
    "requirements.txt",
    "Cargo.toml",
    "go.mod",
    "pom.xml",
    "build.gradle",
    "composer.json",
    "Gemfile",
)
# Root folders that usually hold the source, listed one level deep in the overview.
SOURCE_FOLDERS = ("src", "app", "lib")


async def _optional[T](read: Awaitable[T]) -> T | None:
    """The read's result, or None when GitHub or the review cannot serve it."""
    try:
        return await read
    except AppError:
        return None


def _require_comparison(code: PinnedCode) -> Comparison:
    if code.comparison is None:
        raise AppError("comparison_unavailable", "This review has no changes to show.", 409)
    return code.comparison


def _locate_file(code: PinnedCode, path: str, side: Side) -> tuple[Revision, str]:
    """Return the pinned revision for `side`, and the old path when the file was renamed."""
    path_parts(path)
    if side == "head":
        return code.target.head, path
    if code.target.merge_base is None:
        raise AppError(
            "comparison_unavailable", "This review has no earlier version to compare with.", 409
        )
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
            raise AppError("path_not_found", "That file isn't one of the changed files.", 404)
        await self._ensure_repositories_still_readable(code, token=token)
        return diff

    async def overview(
        self, review_id: UUID, owner: UUID, *, token: SecretStr
    ) -> RepositoryOverview:
        """The root listing, main source folders, changes, README and manifest, read together.
        Each part is best effort, so one missing part never blocks the rest."""
        root = await _optional(self.list_directory(review_id, owner, "", token=token))
        kinds = {entry.path: entry.type for entry in root.entries} if root else {}
        readme = next(
            (p for p, kind in kinds.items() if kind == "file" and p.lower().startswith("readme")),
            None,
        )
        manifest = next((p for p in MANIFESTS if kinds.get(p) == "file"), None)
        folders = [p for p in SOURCE_FOLDERS if kinds.get(p) == "dir"]

        async def read(path: str | None) -> File | None:
            if path is None:
                return None
            return await _optional(self.read_file(review_id, owner, path, "head", token=token))

        changes, readme_file, manifest_file, *listings = await asyncio.gather(
            _optional(self.list_changes(review_id, owner, token=token)),
            read(readme),
            read(manifest),
            *(_optional(self.list_directory(review_id, owner, p, token=token)) for p in folders),
        )
        return RepositoryOverview(
            root=root,
            folders={p: listing for p, listing in zip(folders, listings, strict=True) if listing},
            changes=changes,
            readme=readme_file,
            manifest=manifest_file,
        )

    async def link_lines(
        self, review_id: UUID, owner: UUID, highlight: Highlight, *, token: SecretStr
    ) -> FileReference:
        """Check a highlighted line range against the pinned file and link to it on GitHub."""
        code = await self._review_service.get_pinned_code(review_id, owner)
        revision, path = _locate_file(code, highlight.path, highlight.side)
        file = await self._github.file(revision, path, token=token)
        start, end = highlight.start_line, highlight.end_line
        if start > end or end > _line_count(file.content):
            raise AppError("invalid_line_range", "Those lines aren't in the file.", 422)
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
