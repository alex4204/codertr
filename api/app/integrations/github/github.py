import asyncio
import base64
from collections import OrderedDict
from collections.abc import Sequence
from pathlib import PurePosixPath
from time import monotonic, time
from typing import Any, Literal, cast
from urllib.parse import quote, urlencode, urlsplit

import httpx
from pydantic import BaseModel, RootModel, SecretStr, ValidationError

from app.integrations.github.github_models import (
    BranchChoice,
    ChangedFile,
    Comparison,
    Diff,
    File,
    PinnedTarget,
    PullRequestChoice,
    Repo,
    RepositoryChoice,
    Revision,
    SearchMatch,
    TreeEntry,
    TreeListing,
)
from app.integrations.github.github_payloads import (
    Branch,
    BranchNames,
    GitBlob,
    GitCommit,
    GitComparison,
    GitRepository,
    GitSearch,
    GitTree,
    GitTreeEntry,
    InstallationRepositories,
    Installations,
    OpenPullRequest,
    OpenPullRequests,
    PullRequest,
)
from app.utils.errors import AppError

API = "https://api.github.com"
MAX_PROVIDER_BYTES = 10 * 1024 * 1024
MAX_BLOB_BYTES = 1024 * 1024
MAX_TEXT_BYTES = 256 * 1024
MAX_PATCH_CHARS = 16000
MAX_TREE_ENTRIES = 2000
MAX_COMPARISON_FILES = 100
MAX_CACHE_BYTES = 16 * 1024 * 1024
MAX_CACHE_ENTRIES = 128
MAX_INSTALLATIONS = 10
MAX_LISTED = 100
# A full listing for searching stops after this many pages of MAX_LISTED, and is kept briefly.
MAX_LISTING_PAGES = 10
LISTING_TTL_SECONDS = 60
MAX_LISTINGS = 32


def _name_part(value: str, punctuation: str) -> bool:
    return (
        bool(value)
        and value not in {".", ".."}
        and value.isascii()
        and all(char.isalnum() or char in punctuation for char in value)
    )


def _full_name_valid(value: str) -> bool:
    owner, separator, name = value.partition("/")
    return bool(separator) and _name_part(owner, "-") and _name_part(name, "-_.")


def parse_github_url(value: str, *, pull: bool = False) -> tuple[str, int | None]:
    error = AppError(
        "invalid_pull_request_url" if pull else "invalid_repo_url",
        "Enter a GitHub pull request link, like https://github.com/owner/repo/pull/1."
        if pull
        else "Enter a GitHub repository link, like https://github.com/owner/repo.",
        422,
    )
    try:
        url = urlsplit(value)
    except ValueError:
        raise error from None
    if (
        url.scheme != "https"
        or url.netloc.lower() != "github.com"
        or url.query
        or url.fragment
        or any(ord(char) < 33 for char in value)
    ):
        raise error
    parts = url.path.removeprefix("/").removesuffix("/").split("/")
    if pull and len(parts) == 4 and parts[2] == "pull":
        number = parts[3]
        full_name = "/".join(parts[:2])
        if (
            _full_name_valid(full_name)
            and number.isascii()
            and number.isdigit()
            and len(number) <= 10
            and int(number) > 0
        ):
            return full_name, int(number)
    elif not pull and len(parts) == 2:
        full_name = "/".join(parts).removesuffix(".git")
        if _full_name_valid(full_name):
            return full_name, None
    raise error


def path_parts(path: str, *, root: bool = False) -> list[str]:
    if not path and root:
        return []
    parts = path.split("/")
    if (
        len(path) > 1024
        or len(parts) > 32
        or any(part in {"", ".", ".."} for part in parts)
        or "\\" in path
        or any(ord(char) < 32 or ord(char) == 127 for char in path)
    ):
        raise AppError("invalid_path", "That isn't a valid path in this repository.", 422)
    return parts


def _repository_choice(repo: GitRepository) -> RepositoryChoice:
    owner, name = repo.full_name.split("/")
    return RepositoryChoice(
        full_name=repo.full_name,
        owner=owner,
        name=name,
        private=repo.private,
        default_branch=repo.default_branch,
        html_url=f"https://github.com/{repo.full_name}",
        pushed_at=repo.pushed_at,
    )


def _open_pull_request_choice(pull: OpenPullRequest) -> PullRequestChoice:
    return PullRequestChoice(
        number=pull.number,
        title=pull.title,
        state="open",
        head_ref=pull.head.ref,
        base_ref=pull.base.ref,
        html_url=pull.html_url,
    )


def _blob_url(revision: Revision, path: str) -> str:
    return f"https://github.com/{revision.repo_full_name}/blob/{revision.commit_sha}/{quote(path)}"


class GitHub:
    """GitHub reads with the signed-in user's GitHub App token.

    GitHub answers only for repositories that are public, or private with the app installed and
    readable by that user. Anything else is a 404, reported as not found. Every code read checks
    the repository with the user's token before using the cache, which is shared between users.
    """

    def __init__(self, client: httpx.AsyncClient) -> None:
        self._client = client
        self._cache: OrderedDict[str, bytes] = OrderedDict()
        self._cache_bytes = 0
        # Full listings by request, with when they go stale and whether pages were left.
        self._listings: OrderedDict[str, tuple[float, Sequence[Any], bool]] = OrderedDict()

    async def _get[T: BaseModel](
        self,
        path: str,
        model: type[T],
        *,
        token: SecretStr,
        missing: str = "github_unavailable",
        params: dict[str, str | int] | None = None,
        cache: bool = False,
        search: bool = False,
    ) -> T:
        if cache and path in self._cache:
            self._cache.move_to_end(path)
            return model.model_validate_json(self._cache[path])
        headers = {
            "Authorization": f"Bearer {token.get_secret_value()}",
            "Accept": "application/vnd.github.text-match+json"
            if search
            else "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        try:
            async with self._client.stream(
                "GET",
                f"{API}{path}",
                headers=headers,
                params=params,
                timeout=10,
                follow_redirects=False,
            ) as response:
                self._check_response(response, missing)
                content = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(content) + len(chunk) > MAX_PROVIDER_BYTES:
                        raise AppError(
                            "github_unavailable", "This is too large to load from GitHub.", 502
                        )
                    content.extend(chunk)
            raw = bytes(content)
            result = model.model_validate_json(raw)
        except (httpx.HTTPError, ValidationError):
            raise AppError(
                "github_unavailable",
                "GitHub isn't responding right now. Please try again in a moment.",
                502,
            ) from None
        if cache:
            self._remember(path, raw)
        return result

    async def _every_page[T](
        self,
        path: str,
        model: type[RootModel[list[T]]],
        *,
        token: SecretStr,
        params: dict[str, str | int] | None = None,
    ) -> tuple[list[T], bool]:
        """Every item of a paged listing up to MAX_LISTING_PAGES, and whether pages were left.

        The listing is kept LISTING_TTL_SECONDS and shared between users, so check the user's
        access with `repository` first."""
        params = params or {}
        key = f"{path}?{urlencode(sorted(params.items()))}"
        cached = self._listings.get(key)
        if cached and cached[0] > monotonic():
            self._listings.move_to_end(key)
            return cast(list[T], cached[1]), cached[2]
        items: list[T] = []
        pages_left = True
        for page in range(1, MAX_LISTING_PAGES + 1):
            batch = await self._get(
                path, model, token=token, params=params | {"per_page": MAX_LISTED, "page": page}
            )
            items.extend(batch.root)
            if len(batch.root) < MAX_LISTED:
                pages_left = False
                break
        self._listings[key] = (monotonic() + LISTING_TTL_SECONDS, items, pages_left)
        while len(self._listings) > MAX_LISTINGS:
            self._listings.popitem(last=False)
        return items, pages_left

    def _remember(self, key: str, raw: bytes) -> None:
        previous = self._cache.pop(key, b"")
        self._cache_bytes -= len(previous)
        self._cache[key] = raw
        self._cache_bytes += len(raw)
        while len(self._cache) > MAX_CACHE_ENTRIES or self._cache_bytes > MAX_CACHE_BYTES:
            self._cache_bytes -= len(self._cache.popitem(last=False)[1])

    @staticmethod
    def _check_response(response: httpx.Response, missing: str) -> None:
        status = response.status_code
        if status == 429 or (
            status == 403
            and (
                response.headers.get("x-ratelimit-remaining") == "0"
                or "retry-after" in response.headers
            )
        ):
            retry = response.headers.get("retry-after", "")
            reset = response.headers.get("x-ratelimit-reset", "")
            delay = int(retry) if retry.isascii() and retry.isdigit() and len(retry) < 10 else 60
            if not retry and reset.isascii() and reset.isdigit() and len(reset) < 12:
                delay = int(reset) - int(time()) + 1
            raise AppError(
                "github_rate_limited",
                "GitHub is limiting requests right now. Please wait and try again.",
                429,
                retry_after=max(1, delay),
            )
        if status == 401:
            raise AppError(
                "github_reauthorization_required", "Sign in with GitHub again to continue.", 401
            )
        if status in {404, 409, 422} and missing == "comparison_unavailable":
            raise AppError(missing, "GitHub can't compare these branches.", 409)
        if status == 404 and missing != "github_unavailable":
            raise AppError(
                missing, "That branch, commit or pull request wasn't found on GitHub.", 404
            )
        if not response.is_success:
            raise AppError(
                "github_unavailable",
                "GitHub isn't responding right now. Please try again in a moment.",
                502,
            )

    async def repository(self, full_name: str, *, token: SecretStr) -> GitRepository:
        """The repository, if the user can read it through the app."""
        not_found = AppError(
            "repo_not_found", "Repository not found, or you don't have access to it.", 404
        )
        if not _full_name_valid(full_name):
            raise not_found
        repo = await self._get(
            f"/repos/{full_name}", GitRepository, token=token, missing="repo_not_found"
        )
        if (
            not _full_name_valid(repo.full_name)
            or repo.full_name.casefold() != full_name.casefold()
        ):
            raise not_found
        return repo

    async def installed_repositories(
        self, *, token: SecretStr
    ) -> tuple[list[RepositoryChoice], bool]:
        """Repositories the user can read through the app's installations, most recently pushed
        first, and whether the list was cut short."""
        installations = await self._get(
            "/user/installations",
            Installations,
            token=token,
            params={"per_page": MAX_INSTALLATIONS},
        )
        pages = await asyncio.gather(
            *(
                self._get(
                    f"/user/installations/{installation.id}/repositories",
                    InstallationRepositories,
                    token=token,
                    params={"per_page": MAX_LISTED},
                )
                for installation in installations.installations[:MAX_INSTALLATIONS]
            )
        )
        found = {
            repo.full_name.casefold(): repo
            for page in pages
            for repo in page.repositories
            if _full_name_valid(repo.full_name)
        }
        newest_first = sorted(
            found.values(),
            key=lambda repo: repo.pushed_at.timestamp() if repo.pushed_at else 0,
            reverse=True,
        )
        truncated = installations.total_count > MAX_INSTALLATIONS or any(
            page.total_count > len(page.repositories) for page in pages
        )
        return [_repository_choice(repo) for repo in newest_first], truncated

    async def repository_choice(self, full_name: str, *, token: SecretStr) -> RepositoryChoice:
        return _repository_choice(await self.repository(full_name, token=token))

    async def branches(
        self, full_name: str, *, token: SecretStr
    ) -> tuple[list[BranchChoice], bool]:
        """Up to 100 branches, and whether there may be more."""
        repo = await self.repository(full_name, token=token)
        page = await self._get(
            f"/repos/{repo.full_name}/branches",
            BranchNames,
            token=token,
            params={"per_page": MAX_LISTED},
        )
        branches = [BranchChoice(name=branch.name) for branch in page.root]
        return branches, len(branches) >= MAX_LISTED

    async def every_branch(
        self, full_name: str, *, token: SecretStr
    ) -> tuple[list[BranchChoice], bool]:
        """Every branch up to the listing cap, for searching, and whether pages were left."""
        repo = await self.repository(full_name, token=token)
        branches, pages_left = await self._every_page(
            f"/repos/{repo.full_name}/branches", BranchNames, token=token
        )
        return [BranchChoice(name=branch.name) for branch in branches], pages_left

    async def open_pull_requests(
        self, full_name: str, *, token: SecretStr
    ) -> tuple[list[PullRequestChoice], bool]:
        """Up to 100 open pull requests, most recently updated first, and whether there may be
        more."""
        repo = await self.repository(full_name, token=token)
        page = await self._get(
            f"/repos/{repo.full_name}/pulls",
            OpenPullRequests,
            token=token,
            params={
                "state": "open",
                "sort": "updated",
                "direction": "desc",
                "per_page": MAX_LISTED,
            },
        )
        pulls = [_open_pull_request_choice(pull) for pull in page.root]
        return pulls, len(pulls) >= MAX_LISTED

    async def every_open_pull_request(
        self, full_name: str, *, token: SecretStr
    ) -> tuple[list[PullRequestChoice], bool]:
        """Every open pull request up to the listing cap, most recently updated first, for
        searching, and whether pages were left."""
        repo = await self.repository(full_name, token=token)
        pulls, pages_left = await self._every_page(
            f"/repos/{repo.full_name}/pulls",
            OpenPullRequests,
            token=token,
            params={"state": "open", "sort": "updated", "direction": "desc"},
        )
        return [_open_pull_request_choice(pull) for pull in pulls], pages_left

    async def pull_request_choice(
        self, full_name: str, number: int, *, token: SecretStr
    ) -> PullRequestChoice:
        """A pull request in any state, if it could be reviewed."""
        pull, _ = await self._readable_pull(
            await self.repository(full_name, token=token), number, token=token
        )
        return PullRequestChoice(
            number=pull.number,
            title=pull.title,
            state="merged" if pull.merged_at else pull.state,
            head_ref=pull.head.ref,
            base_ref=pull.base.ref,
            html_url=pull.html_url,
        )

    async def branch(self, repo: GitRepository, branch_name: str, *, token: SecretStr) -> Revision:
        branch = await self._get(
            f"/repos/{repo.full_name}/branches/{quote(branch_name, safe='')}",
            Branch,
            token=token,
            missing="ref_not_found",
        )
        return Revision(repo_full_name=repo.full_name, commit_sha=branch.commit.sha)

    async def pull_request(
        self, repo: GitRepository, number: int, *, token: SecretStr
    ) -> tuple[Revision, Revision]:
        pull, head = await self._readable_pull(repo, number, token=token)
        return (
            Revision(repo_full_name=repo.full_name, commit_sha=pull.base.sha),
            Revision(repo_full_name=head.full_name, commit_sha=pull.head.sha),
        )

    async def _readable_pull(
        self, repo: GitRepository, number: int, *, token: SecretStr
    ) -> tuple[PullRequest, GitRepository]:
        """The pull request and its head repository, which the user must be able to read."""
        pull = await self._get(
            f"/repos/{repo.full_name}/pulls/{number}",
            PullRequest,
            token=token,
            missing="pull_request_not_found",
        )
        not_found = AppError(
            "pull_request_not_found", "Pull request not found, or you don't have access to it.", 404
        )
        head_repo = pull.head.repo
        if not pull.base.repo or pull.base.repo.id != repo.id or not head_repo:
            raise not_found
        # A fork head must be readable by the user too.
        try:
            head = await self.repository(head_repo.full_name, token=token)
        except AppError as error:
            if error.code != "repo_not_found":
                raise
            raise not_found from None
        if head.id != head_repo.id:
            raise not_found
        return pull, head

    async def pin(
        self,
        full_name: str,
        *,
        pull_number: int | None = None,
        head_branch: str | None = None,
        base_branch: str | None = None,
        token: SecretStr,
    ) -> PinnedTarget:
        """Pin a pull request, a branch against its base, or the default branch."""
        metadata = await self.repository(full_name, token=token)
        base = None
        if pull_number is not None:
            base, head = await self.pull_request(metadata, pull_number, token=token)
        elif head_branch is not None:
            base, head = await asyncio.gather(
                self.branch(metadata, base_branch or metadata.default_branch, token=token),
                self.branch(metadata, head_branch, token=token),
            )
        else:
            head = await self.branch(metadata, metadata.default_branch, token=token)
        comparison = await self.compare(base, head, token=token) if base else None
        owner, name = metadata.full_name.split("/")
        return PinnedTarget(
            repo=Repo(
                owner=owner,
                name=name,
                full_name=metadata.full_name,
                description=metadata.description,
                language=metadata.language,
                default_branch=metadata.default_branch,
                commit_sha=head.commit_sha,
                html_url=f"https://github.com/{metadata.full_name}",
            ),
            head=head,
            base=base,
            merge_base=Revision(
                repo_full_name=metadata.full_name, commit_sha=comparison.merge_base_sha
            )
            if comparison
            else None,
            comparison=comparison,
            pull_request_number=pull_number,
        )

    async def compare(self, base: Revision, head: Revision, *, token: SecretStr) -> Comparison:
        head_ref = head.commit_sha
        if base.repo_full_name != head.repo_full_name:
            head_ref = f"{head.repo_full_name.split('/')[0]}:{head_ref}"
        data = await self._get(
            f"/repos/{base.repo_full_name}/compare/{base.commit_sha}...{head_ref}",
            GitComparison,
            token=token,
            missing="comparison_unavailable",
            params={"per_page": 1},
        )
        files = []
        for item in data.files[:MAX_COMPARISON_FILES]:
            patch_status: Literal["available", "truncated", "unavailable"] = "unavailable"
            if item.patch:
                lines = item.patch.splitlines()
                complete = (
                    len(item.patch) <= MAX_PATCH_CHARS
                    and sum(line.startswith("+") for line in lines) >= item.additions
                    and sum(line.startswith("-") for line in lines) >= item.deletions
                )
                patch_status = "available" if complete else "truncated"
            files.append(
                Diff(
                    change=ChangedFile(
                        path=item.filename,
                        previous_path=item.previous_filename,
                        status=item.status,
                        additions=item.additions,
                        deletions=item.deletions,
                    ),
                    patch=item.patch[:MAX_PATCH_CHARS] if item.patch else None,
                    patch_status=patch_status,
                )
            )
        return Comparison(
            merge_base_sha=data.merge_base_commit.sha,
            files=files,
            truncated=len(data.files) > MAX_COMPARISON_FILES,
        )

    async def _tree(self, full_name: str, tree_sha: str, *, token: SecretStr) -> GitTree:
        return await self._get(
            f"/repos/{full_name}/git/trees/{tree_sha}", GitTree, token=token, cache=True
        )

    async def _folder(self, revision: Revision, parts: list[str], *, token: SecretStr) -> GitTree:
        name = revision.repo_full_name
        await self.repository(name, token=token)
        commit = await self._get(
            f"/repos/{name}/git/commits/{revision.commit_sha}", GitCommit, token=token, cache=True
        )
        tree = await self._tree(name, commit.tree.sha, token=token)
        for part in parts:
            entry = self._entry(tree, part)
            if entry.type != "tree":
                raise AppError(
                    "path_not_found", "That folder isn't in this version of the repository.", 404
                )
            tree = await self._tree(name, entry.sha, token=token)
        return tree

    @staticmethod
    def _entry(tree: GitTree, part: str) -> GitTreeEntry:
        for entry in tree.tree:
            if entry.path == part:
                return entry
        if tree.truncated:
            raise AppError("tree_incomplete", "GitHub only returned part of this folder.", 502)
        raise AppError("path_not_found", "That path isn't in this version of the repository.", 404)

    async def tree(self, revision: Revision, path: str, *, token: SecretStr) -> TreeListing:
        tree = await self._folder(revision, path_parts(path, root=True), token=token)
        prefix = f"{path}/" if path else ""
        entries = [
            TreeEntry(
                path=f"{prefix}{entry.path}",
                type="dir" if entry.type == "tree" else "file",
                size=entry.size,
            )
            for entry in tree.tree
            if entry.type == "tree" or (entry.type == "blob" and entry.mode in {"100644", "100755"})
        ]
        return TreeListing(
            entries=entries[:MAX_TREE_ENTRIES],
            truncated=tree.truncated or len(entries) > MAX_TREE_ENTRIES,
        )

    async def file(self, revision: Revision, path: str, *, token: SecretStr) -> File:
        parts = path_parts(path)
        tree = await self._folder(revision, parts[:-1], token=token)
        entry = self._entry(tree, parts[-1])
        if entry.type != "blob" or entry.mode not in {"100644", "100755"}:
            raise AppError(
                "path_not_found", "That file isn't in this version of the repository.", 404
            )
        if entry.size is not None and entry.size > MAX_BLOB_BYTES:
            raise AppError("file_too_large", "This file is too large to show.", 422)
        data = await self._get(
            f"/repos/{revision.repo_full_name}/git/blobs/{entry.sha}",
            GitBlob,
            token=token,
            cache=True,
        )
        try:
            raw = base64.b64decode("".join(data.content.split()), validate=True)
            if b"\x00" in raw:
                raise ValueError("Binary file")
            text = raw.decode("utf-8")
        except ValueError:
            raise AppError(
                "binary_file", "This file isn't text, so it can't be shown.", 422
            ) from None
        if len(raw) > MAX_BLOB_BYTES:
            raise AppError("file_too_large", "This file is too large to show.", 422)
        truncated = len(raw) > MAX_TEXT_BYTES
        if truncated:
            text = raw[:MAX_TEXT_BYTES].decode("utf-8", errors="ignore").rpartition("\n")[0]
        return File(
            path=path,
            size=len(raw),
            language=PurePosixPath(path).suffix.removeprefix(".") or None,
            content=text,
            truncated=truncated,
            html_url=_blob_url(revision, path),
        )

    async def search(
        self, revision: Revision, query: str, *, token: SecretStr
    ) -> list[SearchMatch]:
        repo = await self.repository(revision.repo_full_name, token=token)
        # Treat the query as literal text. The repository qualifier always comes from the session.
        phrase = query.replace('"', " ").replace("\\", " ").strip()
        if not phrase:
            return []
        result = await self._get(
            "/search/code",
            GitSearch,
            token=token,
            params={"q": f'"{phrase}" repo:{repo.full_name}', "per_page": 20},
            search=True,
        )
        return [
            SearchMatch(
                path=item.path,
                fragments=[match.fragment[:500] for match in item.text_matches[:3]],
                html_url=_blob_url(revision, item.path),
            )
            for item in result.items[:20]
            if item.repository.full_name.casefold() == repo.full_name.casefold()
        ]
