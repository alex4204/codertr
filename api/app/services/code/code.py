import asyncio
from uuid import UUID

from pydantic import SecretStr

from app.integrations.github.github import GitHub, path_parts
from app.integrations.github.github_models import (
    Changes,
    Diff,
    File,
    SearchMatch,
    Side,
    TreeListing,
)
from app.repositories.reviews.reviews_map import ReviewRecord
from app.services.reviews.review_records import (
    get_comparison,
    get_pinned_file_location,
    get_review_target,
    read_live_review,
)
from app.utils.errors import AppError
from app.utils.transaction import TransactionFactory


class CodeService:
    """Browsing a review's code at its pinned revisions."""

    def __init__(self, *, transaction: TransactionFactory, github: GitHub) -> None:
        self._transaction = transaction
        self._github = github

    async def list_directory(
        self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr
    ) -> TreeListing:
        record = await read_live_review(self._transaction, review_id, owner)
        return await self._github.tree(get_review_target(record).head, path, token=token)

    async def search_code(
        self, review_id: UUID, owner: UUID, query: str, *, token: SecretStr
    ) -> list[SearchMatch]:
        record = await read_live_review(self._transaction, review_id, owner)
        return await self._github.search(get_review_target(record).head, query, token=token)

    async def read_file(
        self, review_id: UUID, owner: UUID, path: str, side: Side, *, token: SecretStr
    ) -> File:
        record = await read_live_review(self._transaction, review_id, owner)
        revision, pinned_path = get_pinned_file_location(record, path, side)
        return await self._github.file(revision, pinned_path, token=token)

    async def list_changes(self, review_id: UUID, owner: UUID, *, token: SecretStr) -> Changes:
        record = await read_live_review(self._transaction, review_id, owner)
        comparison = get_comparison(record)
        await self._ensure_repositories_still_public(record, token=token)
        return Changes(changes=[f.change for f in comparison.files], truncated=comparison.truncated)

    async def read_diff(self, review_id: UUID, owner: UUID, path: str, *, token: SecretStr) -> Diff:
        record = await read_live_review(self._transaction, review_id, owner)
        path_parts(path)
        diff = next((f for f in get_comparison(record).files if f.change.path == path), None)
        if diff is None:
            raise AppError("path_not_found", "File is not in the pinned comparison", 404)
        await self._ensure_repositories_still_public(record, token=token)
        return diff

    async def _ensure_repositories_still_public(
        self, record: ReviewRecord, *, token: SecretStr
    ) -> None:
        """Stored diffs are served without GitHub, so check their repositories are still public."""
        target = get_review_target(record)
        names = {target.head.repo_full_name}
        if target.base:
            names.add(target.base.repo_full_name)
        await asyncio.gather(*(self._github.repository(name, token=token) for name in names))
