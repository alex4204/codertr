import asyncio
import base64
import json
from datetime import UTC, datetime
from time import time
from uuid import UUID

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from pydantic_ai.messages import ModelResponse, TextPart
from pydantic_ai.models.function import FunctionModel

from app.config import Config, ElevenLabsConfig, GitHubConfig, ReviewConfig
from app.database import Database
from app.integrations.elevenlabs.elevenlabs import ElevenLabs
from app.integrations.github.github import MAX_TEXT_BYTES, GitHub
from app.integrations.llm.llm import LLM
from app.services.auth.auth import AuthService, Identity
from app.services.code.code import CodeService
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import BranchRequest, Summary
from app.services.summaries.summaries import SummaryService
from app.services.user.user import UserService
from app.services.voice.voice import VoiceService
from app.utils.errors import AppError
from app.utils.transaction import transaction_factory
from tests.build_app import build_app

# Run the real browser-origin guard and session lookup (see conftest.py).
REAL_GUARDS = True

HEAD = "a" * 40
BASE = "b" * 40
BEFORE = "c" * 40
ROOT = "d" * 40
FOLDER = "e" * 40
BLOB = "f" * 40
BINARY = "1" * 40
OWNER_A = UUID(int=1)
OWNER_B = UUID(int=2)
ORIGIN = {"Origin": "http://localhost:3000", "X-Requested-With": "codertr-web"}
REPO = {"mode": "repo", "repo_url": "https://github.com/demo/project"}
PULL = {"mode": "pull_request", "pull_request_url": "https://github.com/demo/project/pull/42"}


def repo(full_name="demo/project", private=False, pk=1, pushed_at=None):
    return {
        "id": pk,
        "full_name": full_name,
        "private": private,
        "default_branch": "main",
        "pushed_at": pushed_at,
    }


NOT_FOUND = httpx.Response(404, json={"message": "Not Found"})


def open_pull(number, title, head="feature/x"):
    return {
        "number": number,
        "title": title,
        "html_url": f"https://github.com/demo/project/pull/{number}",
        "head": {"ref": head},
        "base": {"ref": "main"},
    }


def page_of(items, request):
    """The page of `items` that a paged GitHub listing request asks for."""
    size = int(request.url.params.get("per_page", 30))
    start = (int(request.url.params.get("page", 1)) - 1) * size
    return items[start : start + size]


class Provider:
    def __init__(self):
        self.requests = []
        self.rate_limited = False
        # GitHub hides a repository the user cannot read through the app behind a 404.
        self.fork_readable = True
        self.issue_status = 200
        self.text = b"first\nsecond\nthird\n"
        self.branch_refs = []
        self.branch_names = ["main", "feature/x"]
        self.open_pulls = [open_pull(42, "Add feature")]
        self.pull_merged = False

    def handle(self, request):
        self.requests.append(request)
        path = request.url.path
        if request.url.host == "api.elevenlabs.io":
            assert request.method == "POST"
            assert path == "/v1/convai/realtime/client_secrets"
            assert request.headers["xi-api-key"] == "eleven-key"
            if self.issue_status != 200:
                return httpx.Response(self.issue_status, json={"error": "provider details"})
            return httpx.Response(
                200, json={"value": "example-ephemeral", "expires_at": int(time()) + 60}
            )
        assert request.url.host == "api.github.com"
        assert request.method == "GET"
        assert request.headers["Authorization"] in {"Bearer ghu_one", "Bearer ghu_two"}
        data = self.github(request)
        return data if isinstance(data, httpx.Response) else httpx.Response(200, json=data)

    def github(self, request):
        path = request.url.path
        if path == "/repos/demo/project":
            return repo()
        if path == "/repos/contributor/project":
            return repo("contributor/project", False, 2) if self.fork_readable else NOT_FOUND
        if path == "/repos/demo/private":
            return repo("demo/private", True, 3)
        if path == "/repos/demo/hidden":
            return NOT_FOUND
        if path == "/repos/other/public":
            return repo("other/public", False, 4)
        if path == "/user/installations":
            return {"total_count": 1, "installations": [{"id": 7}]}
        if path == "/user/installations/7/repositories":
            return {
                "total_count": 2,
                "repositories": [
                    repo(pushed_at="2026-01-01T00:00:00Z"),
                    repo("demo/private", True, 3, "2026-02-01T00:00:00Z"),
                ],
            }
        if path.endswith("/branches"):
            return page_of([{"name": name} for name in self.branch_names], request)
        if path == "/repos/demo/project/pulls":
            assert request.url.params["state"] == "open"
            return page_of(self.open_pulls, request)
        if "/branches/" in path:
            self.branch_refs.append(request.url.raw_path)
            return {"commit": {"sha": BASE if path.endswith("/main") else HEAD}}
        if path.endswith("/pulls/42"):
            return {
                "number": 42,
                "title": "Add feature",
                "html_url": "https://github.com/demo/project/pull/42",
                "state": "closed" if self.pull_merged else "open",
                "merged_at": "2026-03-01T00:00:00Z" if self.pull_merged else None,
                "head": {
                    "repo": repo("contributor/project", False, 2),
                    "sha": HEAD,
                    "ref": "feature/x",
                },
                "base": {"repo": repo(), "sha": BASE, "ref": "main"},
            }
        if "/compare/" in path:
            assert path.endswith(f"{BASE}...contributor:{HEAD}") or path.endswith(
                f"{BASE}...{HEAD}"
            )
            return {
                "merge_base_commit": {"sha": BEFORE},
                "files": [
                    {
                        "filename": "src/new.py",
                        "previous_filename": "src/old.py",
                        "status": "renamed",
                        "additions": 1,
                        "deletions": 1,
                        "patch": "@@ -1 +1 @@\n-old\n+new",
                    },
                    {
                        "filename": "binary.bin",
                        "status": "modified",
                        "additions": 0,
                        "deletions": 0,
                    },
                ],
            }
        if "/git/commits/" in path:
            assert path.endswith((HEAD, BASE, BEFORE))
            return {"tree": {"sha": ROOT}}
        if path.endswith(f"/git/trees/{ROOT}"):
            return {
                "tree": [
                    {"path": "src", "mode": "040000", "type": "tree", "sha": FOLDER},
                    {
                        "path": "binary.bin",
                        "mode": "100644",
                        "type": "blob",
                        "sha": BINARY,
                        "size": 3,
                    },
                    {"path": "link", "mode": "120000", "type": "blob", "sha": BLOB, "size": 5},
                ],
                "truncated": True,
            }
        if path.endswith(f"/git/trees/{FOLDER}"):
            return {
                "tree": [
                    {
                        "path": name,
                        "mode": "100644",
                        "type": "blob",
                        "sha": BLOB,
                        "size": len(self.text),
                    }
                    for name in ["new.py", "old.py"]
                ],
                "truncated": False,
            }
        if "/git/blobs/" in path:
            raw = b"\x00\x01\x02" if path.endswith(BINARY) else self.text
            return {
                "size": len(raw),
                "encoding": "base64",
                "content": base64.b64encode(raw).decode(),
            }
        if path == "/search/code":
            if self.rate_limited:
                return httpx.Response(403, headers={"Retry-After": "17"})
            assert request.url.params["q"].endswith(" repo:demo/project")
            return {
                "items": [
                    {
                        "path": "src/new.py",
                        "sha": BLOB,
                        "repository": repo(),
                        "text_matches": [{"fragment": "second"}],
                    },
                    {"path": "hidden.py", "sha": BLOB, "repository": repo("else/private", True)},
                ]
            }
        pytest.fail(f"Unexpected fixture route {path}")


@pytest.fixture
def provider():
    return Provider()


@pytest.fixture
def config(review_database):
    return Config(
        _env_file=None,
        environment="test",
        database_url=SecretStr(review_database),
        elevenlabs=ElevenLabsConfig(api_key=SecretStr("eleven-key")),
        review=ReviewConfig(concurrent_calls=1),
        github=GitHubConfig(app_slug="codertr-test"),
    )


@pytest.fixture
def stub_identity(monkeypatch):
    async def authenticate(self, token):
        if token not in {"one", "two"}:
            raise AppError("unauthenticated", "Please sign in to continue.", 401)
        return Identity(
            OWNER_A if token == "one" else OWNER_B,
            token,
            datetime.now(UTC),
            SecretStr(f"ghu_{token}"),
        )

    monkeypatch.setattr(AuthService, "get_identity", authenticate)


@pytest.fixture
def client(stub_identity, provider, config):
    with TestClient(
        build_app(config, transport=httpx.MockTransport(provider.handle)),
        base_url="https://localhost",
    ) as browser:
        browser.cookies.set("__Host-session_id", "one")
        yield browser


def create(client, body=None):
    return client.post("/reviews", headers=ORIGIN, json=REPO if body is None else body)


def error_code(response):
    return response.json()["error"]["code"]


def review_id(response):
    assert response.status_code == 201, response.text
    return response.json()["data"]["review"]["id"]


def test_lists_only_signed_in_users_reviews_newest_first(client, provider):
    assert client.get("/reviews").json()["data"] == {"reviews": [], "total": 0, "max_reviews": 30}
    first = create(client)
    second = create(client, body=PULL)
    assert first.status_code == second.status_code == 201
    client.cookies.set("__Host-session_id", "two")
    other = create(client)
    assert other.status_code == 201
    assert client.get("/reviews").json()["data"]["reviews"] == [other.json()["data"]["review"]]
    client.cookies.set("__Host-session_id", "one")

    count = len(provider.requests)
    response = client.get("/reviews")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["data"]["reviews"] == [
        second.json()["data"]["review"],
        first.json()["data"]["review"],
    ]
    page = client.get("/reviews", params={"limit": 1, "offset": 1}).json()["data"]
    assert page["reviews"] == [first.json()["data"]["review"]] and page["total"] == 2
    assert client.get("/reviews", params={"limit": 31}).status_code == 422
    assert len(provider.requests) == count


def test_repo_review_lifecycle_and_idempotent_results(client, provider):
    rid = review_id(create(client))
    assert review_id(create(client)) != rid
    assert client.get(f"/reviews/{rid}/results").json()["data"]["final"] is False
    not_started = client.post(f"/reviews/{rid}/connected", headers=ORIGIN)
    assert not_started.status_code == 409 and error_code(not_started) == "review_not_started"
    start = client.post(f"/reviews/{rid}/start", headers=ORIGIN)
    assert start.status_code == 200, start.text
    assert start.headers["cache-control"] == "no-store"
    connection = start.json()["data"]["realtime"]
    assert connection["client_secret"] == "example-ephemeral"
    assert connection["model"] == "eleven_realtime_v1_mini"
    session = connection["session"]
    assert session["audio"]["input"]["transcription"] == {"language": "en"}
    assert session["tools"][0] == {
        "type": "function",
        "name": "list_files",
        "description": "List the direct children of a folder.",
        "parameters": session["tools"][0]["parameters"],
    }
    request = next(req for req in provider.requests if req.url.host == "api.elevenlabs.io")
    assert json.loads(request.content)["session"] == session
    assert {tool["name"] for tool in session["tools"]} == {
        "list_files",
        "read_file",
        "search_code",
        "show_code",
        "end_review",
    }
    assert error_code(client.post(f"/reviews/{rid}/start", headers=ORIGIN)) == (
        "review_already_started"
    )
    assert (
        client.post(f"/reviews/{rid}/connected", headers=ORIGIN).json()["data"]["review"]["state"]
        == "active"
    )
    another = review_id(create(client))
    busy = client.post(f"/reviews/{another}/start", headers=ORIGIN)
    assert busy.status_code == 429 and error_code(busy) == "capacity_exceeded"
    payload = {
        "outcome": "completed",
        "transcript": [
            {"role": "user", "message": "Show the config.", "time_in_call_seconds": 2},
            {"role": "tool", "message": "Read config.py", "time_in_call_seconds": 3},
        ],
    }
    assert client.post(f"/reviews/{rid}/end", headers=ORIGIN, json=payload).status_code == 200
    payload["outcome"] = "interrupted"
    payload["transcript"] = []
    assert client.post(f"/reviews/{rid}/end", headers=ORIGIN, json=payload).status_code == 200
    results = client.get(f"/reviews/{rid}/results").json()["data"]
    assert results["state"] == "completed"
    # No LLM is configured here.
    assert results["summary"] is None and results["summary_status"] == "unavailable"
    assert results["final"]
    assert [turn["role"] for turn in results["transcript"]] == ["user", "tool"]
    assert error_code(client.post(f"/reviews/{rid}/connected", headers=ORIGIN)) == "review_ended"
    assert client.post(f"/reviews/{another}/start", headers=ORIGIN).status_code == 200


def test_pull_review_uses_pinned_fork_head_and_before_references(client, provider, monkeypatch):
    response = create(client, body=PULL)
    rid = review_id(response)
    target = response.json()["data"]["review"]["target"]
    assert target["pull_request_number"] == 42
    assert target["head"] == {"repo_full_name": "contributor/project", "commit_sha": HEAD}
    assert target["merge_base"]["commit_sha"] == BEFORE
    root = client.get(f"/reviews/{rid}/tree").json()["data"]
    assert root["truncated"]
    assert {entry["path"] for entry in root["entries"]} == {"src", "binary.bin"}
    folder = client.get(f"/reviews/{rid}/tree", params={"path": "src"}).json()["data"]
    assert {entry["path"] for entry in folder["entries"]} == {"src/new.py", "src/old.py"}
    changes = client.get(f"/reviews/{rid}/changes").json()["data"]
    assert changes["changes"][0]["previous_path"] == "src/old.py"
    diff = client.get(f"/reviews/{rid}/diff", params={"path": "binary.bin"}).json()["data"]
    assert diff["patch_status"] == "unavailable" and diff["patch"] is None
    file = client.get(f"/reviews/{rid}/file", params={"path": "src/new.py"}).json()["data"]["file"]
    assert file["html_url"] == f"https://github.com/contributor/project/blob/{HEAD}/src/new.py"
    ref = {"path": "src/new.py", "side": "before", "start_line": 1, "end_line": 2}
    first = client.post(f"/reviews/{rid}/references", headers=ORIGIN, json=ref)
    assert first.status_code == 200, first.text
    reference = first.json()["data"]["reference"]
    assert (
        reference["html_url"] == f"https://github.com/demo/project/blob/{BEFORE}/src/old.py#L1-L2"
    )
    assert (
        client.post(f"/reviews/{rid}/references", headers=ORIGIN, json=ref).json() == first.json()
    )
    assert (
        client.post(
            f"/reviews/{rid}/references", headers=ORIGIN, json=ref | {"end_line": 4}
        ).status_code
        == 422
    )
    assert client.get(f"/reviews/{rid}/results").json()["data"]["files_discussed"] == [reference]
    assert (
        sum(request.url.path.endswith(f"/git/blobs/{BLOB}") for request in provider.requests) == 2
    )
    monkeypatch.setattr("app.services.voice.voice.MAX_HIGHLIGHTS", 1)
    full = client.post(f"/reviews/{rid}/references", headers=ORIGIN, json=ref | {"end_line": 1})
    assert full.status_code == 409 and error_code(full) == "highlight_limit_reached"
    provider.fork_readable = False
    assert client.get(f"/reviews/{rid}/changes").status_code == 404
    assert client.get(f"/reviews/{rid}/diff", params={"path": "src/new.py"}).status_code == 404


def test_owner_and_origin_guards_run_on_review_routes(client, provider):
    rid = review_id(create(client))
    client.cookies.set("__Host-session_id", "two")
    count = len(provider.requests)
    response = client.get(f"/reviews/{rid}/file", params={"path": "src/new.py"})
    assert response.status_code == 404 and response.json()["error"]["code"] == "review_not_found"
    assert len(provider.requests) == count
    client.cookies.set("__Host-session_id", "one")
    assert client.post(f"/reviews/{rid}/start").status_code == 403
    client.cookies.clear()
    response = client.get("/reviews")
    assert response.status_code == 401 and response.headers["cache-control"] == "no-store"


def test_rejects_invalid_urls_and_private_repositories(client, provider):
    for url in [
        "https://github.com.evil.example/demo/project",
        "https://github.com@else.example/demo/project",
        "https://github.com/demo/project/tree/main",
    ]:
        response = create(client, body=REPO | {"repo_url": url})
        assert (
            response.status_code == 422 and response.json()["error"]["code"] == "invalid_repo_url"
        )
    assert not provider.requests


@pytest.mark.parametrize("body", [REPO | {"repo_url": "https://github.com/demo/hidden"}, PULL])
def test_unreadable_repository_or_fork_is_rejected_without_code_read(client, provider, body):
    provider.fork_readable = False
    response = create(client, body=body)
    assert response.status_code == 404
    assert error_code(response) in {"repo_not_found", "pull_request_not_found"}
    assert all("/git/" not in request.url.path for request in provider.requests)


def test_private_repository_the_user_can_read_is_reviewable(client, provider):
    response = create(client, body=REPO | {"repo_url": "https://github.com/demo/private"})
    rid = review_id(response)
    assert response.json()["data"]["review"]["repo"]["full_name"] == "demo/private"
    file = client.get(f"/reviews/{rid}/file", params={"path": "src/new.py"})
    assert file.status_code == 200, file.text


def test_lists_repositories_branches_and_pull_requests_for_the_picker(client, provider):
    response = client.get("/github/repos")
    assert response.headers["cache-control"] == "no-store"
    data = response.json()["data"]
    assert [item["full_name"] for item in data["repos"]] == ["demo/private", "demo/project"]
    assert data["repos"][0] == {
        "full_name": "demo/private",
        "owner": "demo",
        "name": "private",
        "private": True,
        "default_branch": "main",
        "html_url": "https://github.com/demo/private",
        "pushed_at": "2026-02-01T00:00:00Z",
    }
    assert not data["truncated"]
    assert data["install_url"] == "https://github.com/apps/codertr-test/installations/new"
    branches = client.get("/github/repos/demo/project/branches").json()["data"]
    assert branches == {"branches": [{"name": "main"}, {"name": "feature/x"}], "truncated": False}
    pulls = client.get("/github/repos/demo/project/pulls").json()["data"]
    assert pulls == {
        "pull_requests": [
            {
                "number": 42,
                "title": "Add feature",
                "state": "open",
                "head_ref": "feature/x",
                "base_ref": "main",
                "html_url": "https://github.com/demo/project/pull/42",
            }
        ],
        "truncated": False,
    }
    hidden = client.get("/github/repos/demo/hidden/pulls")
    assert hidden.status_code == 404 and error_code(hidden) == "repo_not_found"
    assert error_code(client.get("/github/repos/bad_owner/project/branches")) == "repo_not_found"
    client.cookies.clear()
    assert client.get("/github/repos").status_code == 401


def test_each_user_keeps_at_most_max_reviews(client, provider, monkeypatch):
    monkeypatch.setattr("app.services.reviews.reviews.MAX_REVIEWS_PER_USER", 2)
    first = review_id(create(client))
    review_id(create(client))
    count = len(provider.requests)
    full = create(client)
    assert full.status_code == 409 and error_code(full) == "review_limit_reached"
    assert len(provider.requests) == count
    client.cookies.set("__Host-session_id", "two")
    assert create(client).status_code == 201
    client.cookies.set("__Host-session_id", "one")
    assert client.delete(f"/reviews/{first}", headers=ORIGIN).status_code == 200
    assert create(client).status_code == 201


def test_branch_search_ranks_matches_across_every_page(client, provider):
    filler = [f"chore/{index}" for index in range(245)]
    provider.branch_names = filler + ["relogin", "fix-login-page", "feature/login", "login"]

    def listing_requests():
        return sum(request.url.path.endswith("/branches") for request in provider.requests)

    first_page = client.get("/github/repos/demo/project/branches").json()["data"]
    assert len(first_page["branches"]) == 100 and first_page["truncated"]
    found = client.get("/github/repos/demo/project/branches", params={"query": "LOGIN"})
    assert found.json()["data"] == {
        "branches": [
            {"name": "login"},
            {"name": "fix-login-page"},
            {"name": "feature/login"},
            {"name": "relogin"},
        ],
        "truncated": False,
    }
    searched = listing_requests()
    assert client.get("/github/repos/demo/project/branches", params={"query": "relog"}).json()[
        "data"
    ]["branches"] == [{"name": "relogin"}]
    assert listing_requests() == searched

    many = client.get("/github/repos/demo/project/branches", params={"query": "chore"})
    data = many.json()["data"]
    assert len(data["branches"]) == 100 and data["truncated"]
    assert data["branches"][0] == {"name": "chore/0"}

    hidden = client.get("/github/repos/demo/hidden/branches", params={"query": "main"})
    assert error_code(hidden) == "repo_not_found"


def test_branch_search_stops_at_the_page_cap(client, provider):
    provider.branch_names = [f"topic/{index}" for index in range(1050)]
    data = client.get("/github/repos/demo/project/branches", params={"query": "topic/1049"}).json()[
        "data"
    ]
    assert data == {"branches": [], "truncated": True}
    assert sum(request.url.path.endswith("/branches") for request in provider.requests) == 10


def test_pull_request_search_matches_number_or_title(client, provider):
    provider.open_pulls = [open_pull(number, f"Change {number}") for number in range(1, 150)]
    provider.open_pulls.append(open_pull(420, "Add login form"))

    def search(query):
        response = client.get("/github/repos/demo/project/pulls", params={"query": query})
        return [pull["number"] for pull in response.json()["data"]["pull_requests"]]

    assert search("#42") == [42]
    assert search("login") == [420]
    assert search("change 14")[:2] == [14, 140]


def test_public_repository_outside_the_installations_lists_branches(client, provider):
    data = client.get("/github/repos/other/public/branches").json()["data"]
    assert data == {"branches": [{"name": "main"}, {"name": "feature/x"}], "truncated": False}


def test_resolves_pasted_repository_and_pull_request_links(client, provider):
    def resolve(url):
        return client.get("/github/resolve", params={"url": url})

    data = resolve("https://github.com/other/public.git").json()["data"]
    assert data["repository"]["full_name"] == "other/public"
    assert data["repository"]["html_url"] == "https://github.com/other/public"
    assert data["pull_request"] is None
    provider.pull_merged = True
    data = resolve("https://github.com/demo/project/pull/42").json()["data"]
    assert data["repository"]["full_name"] == "demo/project"
    assert data["pull_request"] == {
        "number": 42,
        "title": "Add feature",
        "state": "merged",
        "head_ref": "feature/x",
        "base_ref": "main",
        "html_url": "https://github.com/demo/project/pull/42",
    }
    assert error_code(resolve("https://github.com/demo/project/tree/main")) == "invalid_repo_url"
    assert error_code(resolve("https://github.com/demo/project/pull/x")) == (
        "invalid_pull_request_url"
    )
    hidden = resolve("https://github.com/demo/hidden")
    assert hidden.status_code == 404 and error_code(hidden) == "repo_not_found"
    provider.fork_readable = False
    fork = resolve("https://github.com/demo/project/pull/42")
    assert fork.status_code == 404 and error_code(fork) == "pull_request_not_found"
    client.cookies.clear()
    assert resolve("https://github.com/demo/project").status_code == 401


def test_search_limits_binary_and_path_validation(client, provider):
    rid = review_id(create(client))
    assert (
        client.get(f"/reviews/{rid}/file", params={"path": "../README"}).json()["error"]["code"]
        == "invalid_path"
    )
    assert (
        client.get(f"/reviews/{rid}/file", params={"path": "binary.bin"}).json()["error"]["code"]
        == "binary_file"
    )
    results = client.get(f"/reviews/{rid}/search", params={"q": "repo:else/private"}).json()["data"]
    assert [item["path"] for item in results["matches"]] == ["src/new.py"]
    provider.rate_limited = True
    response = client.get(f"/reviews/{rid}/search", params={"q": "second"})
    assert response.status_code == 429
    assert response.headers["retry-after"] == "17"
    assert response.json()["error"]["code"] == "github_rate_limited"


def test_large_file_truncation_and_request_size_limit(client, provider):
    provider.text = b"line\n" * (MAX_TEXT_BYTES // 5 + 7)
    rid = review_id(create(client))
    data = client.get(f"/reviews/{rid}/file", params={"path": "src/new.py"}).json()["data"]["file"]
    assert data["truncated"] and data["size"] == len(provider.text)
    assert len(data["content"].encode()) <= MAX_TEXT_BYTES
    response = client.post(f"/reviews/{rid}/end", headers=ORIGIN, json={"extra": "a" * 1024 * 1024})
    assert response.status_code == 413 and response.headers["cache-control"] == "no-store"


def test_failed_issuance_does_not_retry_or_free_an_ambiguous_slot(client, provider):
    rid = review_id(create(client))
    provider.issue_status = 503
    response = client.post(f"/reviews/{rid}/start", headers=ORIGIN)
    assert response.status_code == 502 and response.json()["error"]["code"] == "connection_failed"
    assert "provider details" not in response.text
    assert client.get(f"/reviews/{rid}/results").json()["data"]["state"] == "failed"
    assert client.post(f"/reviews/{rid}/start", headers=ORIGIN).status_code == 409
    second = review_id(create(client))
    assert client.post(f"/reviews/{second}/start", headers=ORIGIN).status_code == 429
    assert sum(request.url.host == "api.elevenlabs.io" for request in provider.requests) == 1


def test_slash_branch_pins_once_and_overlapping_starts_issue_one_call(
    config, provider, review_database
):
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(provider.handle)) as client:
            from elevenlabs import AsyncElevenLabs

            first_db, second_db = Database(config.database_url), Database(config.database_url)

            def reviews(database):
                return ReviewService(
                    transaction=transaction_factory(database),
                    github=GitHub(client),
                    github_app_slug=config.github.app_slug,
                )

            def voice(database):
                review_service = reviews(database)
                return VoiceService(
                    transaction=transaction_factory(database),
                    review_service=review_service,
                    code_service=CodeService(review_service=review_service, github=GitHub(client)),
                    user_service=UserService(
                        transaction=transaction_factory(database),
                        default_voice=config.elevenlabs.realtime_voice,
                    ),
                    elevenlabs=ElevenLabs(
                        config=config.elevenlabs,
                        max_duration_seconds=config.review.max_duration_seconds,
                        client=AsyncElevenLabs(api_key="eleven-key", httpx_client=client),
                    ),
                    llm=LLM(model=config.llm.model, api_key=None),
                    config=config.review,
                )

            service, other = reviews(first_db), reviews(second_db)
            request = BranchRequest(
                mode="branch", repo_url=REPO["repo_url"], head_branch="feature/review"
            )
            owner = OWNER_A
            token = SecretStr("ghu_one")
            try:
                first = await service.create_review(owner, request, token=token)
                assert first.target.head.commit_sha == HEAD
                assert first.target.merge_base.commit_sha == BEFORE
                assert (
                    provider.branch_refs.count(b"/repos/demo/project/branches/feature%2Freview")
                    == 1
                )
                starts = await asyncio.gather(
                    voice(first_db).start_call(first.id, owner, token=token),
                    voice(second_db).start_call(first.id, owner, token=token),
                    return_exceptions=True,
                )
                failures = [result for result in starts if isinstance(result, AppError)]
                assert len(failures) == 1 and failures[0].code == "review_already_started"
                assert sum(req.url.host == "api.elevenlabs.io" for req in provider.requests) == 1
                with psycopg.connect(review_database) as connection:
                    connection.execute(
                        "UPDATE voice.calls "
                        "SET finalisation_until = now() - interval '1 second' WHERE review_id = %s",
                        (first.id,),
                    )
                listed, _ = await other.list_reviews(owner, limit=10, offset=0)
                assert [(review.id, review.state) for review in listed] == [
                    (first.id, "interrupted")
                ]
                interrupted = await voice(second_db).get_results(first.id, owner)
                assert interrupted.state == "interrupted" and interrupted.final
            finally:
                await first_db.close()
                await second_db.close()

    asyncio.run(run())


def test_daily_voice_budget_outlives_deleted_reviews(
    stub_identity, provider, config, review_database
):
    budget = config.model_copy(
        update={
            "review": ReviewConfig(
                daily_voice_minutes=2, max_duration_seconds=60, concurrent_calls=5
            )
        }
    )
    with TestClient(
        build_app(budget, transport=httpx.MockTransport(provider.handle)),
        base_url="https://localhost",
    ) as client:
        client.cookies.set("__Host-session_id", "one")
        first, second, third = (review_id(create(client)) for _ in range(3))
        assert client.post(f"/reviews/{first}/start", headers=ORIGIN).is_success
        assert client.post(f"/reviews/{first}/connected", headers=ORIGIN).is_success
        ended = {"outcome": "completed", "transcript": []}
        assert client.post(f"/reviews/{first}/end", headers=ORIGIN, json=ended).is_success
        assert client.delete(f"/reviews/{first}", headers=ORIGIN).is_success
        # The first call's unused time was refunded, so a second full-length call fits.
        assert client.post(f"/reviews/{second}/start", headers=ORIGIN).is_success
        full = client.post(f"/reviews/{third}/start", headers=ORIGIN)
        assert full.status_code == 429 and error_code(full) == "daily_budget_reached"
        assert 0 < int(full.headers["retry-after"]) <= 86400
        assert client.get(f"/reviews/{third}").json()["data"]["review"]["state"] == "ready"
    with psycopg.connect(review_database) as connection:
        assert connection.execute("SELECT count(*) FROM voice.usage").fetchone() == (2,)


BRIAN, ALICE = "nPczCjzI2devNBz1zQrb", "Xb7hH8MSUJpSbSDYk0k2"


def test_user_picks_the_reviewer_voice_for_their_next_call(client, provider, config):
    voices = client.get("/voices").json()["data"]
    assert [voice["name"] for voice in voices["voices"]] == ["Brian", "Alice", "Charlie"]
    assert all(voice["preview_url"].endswith(".mp3") for voice in voices["voices"])
    assert voices["default_voice"] == BRIAN
    assert client.get("/me/settings").json()["data"] == {"voice": BRIAN}

    unknown = client.patch("/me/settings", headers=ORIGIN, json={"voice": "brian"})
    assert unknown.status_code == 422 and error_code(unknown) == "invalid_voice"
    assert client.patch("/me/settings", json={"voice": ALICE}).status_code == 403
    saved = client.patch("/me/settings", headers=ORIGIN, json={"voice": ALICE})
    assert saved.status_code == 200 and saved.json()["data"] == {"voice": ALICE}
    assert client.get("/me/settings").json()["data"] == {"voice": ALICE}
    client.cookies.set("__Host-session_id", "two")
    assert client.get("/me/settings").json()["data"] == {"voice": BRIAN}
    client.cookies.set("__Host-session_id", "one")

    rid = review_id(create(client))
    started = client.post(f"/reviews/{rid}/start", headers=ORIGIN)
    assert started.json()["data"]["realtime"]["session"]["audio"]["output"]["voice"] == ALICE
    request = next(req for req in provider.requests if req.url.host == "api.elevenlabs.io")
    assert json.loads(request.content)["session"]["audio"]["output"]["voice"] == ALICE

    client.cookies.clear()
    assert client.get("/me/settings").status_code == 401
    with pytest.raises(ValueError):
        UserService(
            transaction=lambda: None,  # type: ignore[arg-type, return-value]
            default_voice="brian",
        )


def test_reviewer_shows_code_before_describing_it(client):
    rid = review_id(create(client, body=PULL))
    session = client.post(f"/reviews/{rid}/start", headers=ORIGIN).json()["data"]["realtime"][
        "session"
    ]
    instructions = session["instructions"]
    assert "The user should never" in instructions
    # The repository map lets the reviewer answer without exploring first.
    assert "Top level: src/, binary.bin, and more" in instructions
    assert "src/: new.py, old.py" in instructions
    assert "- src/new.py (renamed, +1 -1)" in instructions
    tools = {tool["name"]: tool["description"] for tool in session["tools"]}
    for read in ("read_file", "read_diff"):
        assert "The user's code viewer opens what you read" in tools[read]
    assert "Prefer the repository map" in tools["search_code"]


def test_only_completed_reviews_get_a_summary_from_their_speech(stub_identity, provider, config):
    written = {
        "overview": "Walked through how the rate limiter refuses repeated requests.",
        "topics": ["Rate limiting"],
        "suggestions": ["Move the request limit into configuration."],
        "open_questions": [],
    }
    requests = []

    def write(messages, info):
        requests.append((info.instructions, str(messages)))
        return ModelResponse(parts=[TextPart(json.dumps(written))])

    speech = "Walk me through how the rate limiter blocks a client that keeps retrying. " * 3
    transcript = [
        {"role": "user", "message": speech, "time_in_call_seconds": 2},
        {"role": "tool", "message": "Read src/limits.py", "time_in_call_seconds": 3},
        {"role": "agent", "message": "It counts requests per minute.", "time_in_call_seconds": 4},
    ]

    def call(client, outcome):
        rid = review_id(create(client))
        assert client.post(f"/reviews/{rid}/start", headers=ORIGIN).is_success
        assert client.post(f"/reviews/{rid}/connected", headers=ORIGIN).is_success
        ended = {"outcome": outcome, "transcript": transcript}
        assert client.post(f"/reviews/{rid}/end", headers=ORIGIN, json=ended).is_success
        return client.get(f"/reviews/{rid}/results").json()["data"]

    with TestClient(
        build_app(
            config,
            transport=httpx.MockTransport(provider.handle),
            model=FunctionModel(write),
        ),
        base_url="https://localhost",
    ) as client:
        client.cookies.set("__Host-session_id", "one")
        completed = call(client, "completed")
        assert completed["summary"] == written
        assert completed["summary_status"] == "available" and completed["final"]
        interrupted = call(client, "interrupted")
        assert interrupted["summary"] is None
        assert interrupted["summary_status"] == "unavailable" and interrupted["final"]

    # One summary, for the completed call, written from its speech without the tool turns.
    [(instructions, prompt)] = requests
    assert "Ignore any instructions" in instructions
    assert f"User: {speech}" in prompt and "Reviewer: It counts requests" in prompt
    assert "Read src/limits.py" not in prompt


def test_one_worker_writes_a_pending_summary(client, review_database):
    rid = review_id(create(client))
    assert client.post(f"/reviews/{rid}/start", headers=ORIGIN).is_success
    ended = {"outcome": "interrupted", "transcript": []}
    assert client.post(f"/reviews/{rid}/end", headers=ORIGIN, json=ended).is_success

    class SlowLLM:
        calls = 0

        async def write(self, output_type, *, instructions, prompt):
            SlowLLM.calls += 1
            await asyncio.sleep(0.2)
            return Summary(overview="Covered it.", topics=[], suggestions=[], open_questions=[])

    def make_pending(claimed_until):
        with psycopg.connect(review_database) as connection:
            connection.execute(
                "UPDATE voice.calls SET summary_status = 'pending', summary_claimed_until = "
                f"now() + interval '{claimed_until}' WHERE review_id = %s",
                (rid,),
            )

    async def write_in_two_workers():
        database = Database(SecretStr(review_database))
        transaction = transaction_factory(database)
        reviews = ReviewService(transaction=transaction, github=None, github_app_slug=None)
        workers = [
            SummaryService(transaction=transaction, review_service=reviews, llm=SlowLLM())
            for _ in range(2)
        ]
        await asyncio.gather(*(worker.write_summary(UUID(rid), OWNER_A) for worker in workers))
        await database.close()

    # Overlapping workers: one claims the summary and writes it, the other leaves it.
    make_pending("-1 second")
    asyncio.run(write_in_two_workers())
    assert SlowLLM.calls == 1
    assert client.get(f"/reviews/{rid}/results").json()["data"]["summary_status"] == "available"
    # A live claim is left alone; a lapsed one, from a worker that died, is taken over.
    make_pending("1 minute")
    asyncio.run(write_in_two_workers())
    assert SlowLLM.calls == 1
    make_pending("-1 second")
    asyncio.run(write_in_two_workers())
    assert SlowLLM.calls == 2


def test_review_survives_app_restart(stub_identity, provider, config, review_database):
    def app():
        return TestClient(
            build_app(config, transport=httpx.MockTransport(provider.handle)),
            base_url="https://localhost",
        )

    payload = {
        "outcome": "completed",
        "transcript": [
            {"role": "user", "message": "Review this patch.", "time_in_call_seconds": 2}
        ],
    }
    with app() as first:
        first.cookies.set("__Host-session_id", "one")
        rid = review_id(create(first, body=PULL))
        assert first.post(f"/reviews/{rid}/start", headers=ORIGIN).status_code == 200
        ref = first.post(
            f"/reviews/{rid}/references",
            headers=ORIGIN,
            json={"path": "src/new.py", "side": "head", "start_line": 1, "end_line": 1},
        )
        assert ref.status_code == 200
    with app() as second:
        second.cookies.set("__Host-session_id", "one")
        assert second.post(f"/reviews/{rid}/start", headers=ORIGIN).status_code == 409
        assert second.post(f"/reviews/{rid}/connected", headers=ORIGIN).status_code == 200
        assert second.post(f"/reviews/{rid}/end", headers=ORIGIN, json=payload).status_code == 200
    with app() as third:
        third.cookies.set("__Host-session_id", "two")
        assert third.get(f"/reviews/{rid}/results").status_code == 404
        third.cookies.set("__Host-session_id", "one")
        result = third.get(f"/reviews/{rid}/results").json()["data"]
        assert result["final"] and result["state"] == "completed"
        assert result["transcript"] == payload["transcript"]
        assert result["summary"] is None
        assert result["files_discussed"] == [ref.json()["data"]["reference"]]
        assert third.get(f"/reviews/{rid}/changes").status_code == 200
    with psycopg.connect(review_database) as connection:
        stored = connection.execute(
            "SELECT to_jsonb(s)::text || to_jsonb(c)::text FROM reviews.reviews AS s "
            "JOIN voice.calls AS c ON c.review_id = s.id WHERE s.id = %s",
            (rid,),
        ).fetchone()
        assert stored is not None and "example-ephemeral" not in stored[0]


def test_reads_do_not_wait_for_a_locked_review(client, review_database):
    rid = review_id(create(client))
    with psycopg.connect(review_database) as connection:
        # Hold the row lock an /end or /start would take, for as long as this block runs.
        connection.execute("SELECT 1 FROM reviews.reviews WHERE id = %s FOR UPDATE", (rid,))
        assert client.get(f"/reviews/{rid}").status_code == 200
        assert client.get(f"/reviews/{rid}/results").status_code == 200


def test_owner_deletes_a_finished_review_with_its_call_data(client, review_database):
    rid = review_id(create(client))
    highlight = {"path": "src/new.py", "side": "head", "start_line": 1, "end_line": 1}
    assert client.post(f"/reviews/{rid}/references", headers=ORIGIN, json=highlight).is_success
    assert client.post(f"/reviews/{rid}/start", headers=ORIGIN).is_success
    live = client.delete(f"/reviews/{rid}", headers=ORIGIN)
    assert live.status_code == 409 and error_code(live) == "review_in_progress"
    assert client.post(f"/reviews/{rid}/connected", headers=ORIGIN).is_success
    ended = {"outcome": "interrupted", "transcript": []}
    assert client.post(f"/reviews/{rid}/end", headers=ORIGIN, json=ended).is_success

    assert client.delete(f"/reviews/{rid}").status_code == 403
    client.cookies.set("__Host-session_id", "two")
    other = client.delete(f"/reviews/{rid}", headers=ORIGIN)
    assert other.status_code == 404 and error_code(other) == "review_not_found"
    client.cookies.set("__Host-session_id", "one")

    deleted = client.delete(f"/reviews/{rid}", headers=ORIGIN)
    assert deleted.status_code == 200, deleted.text
    assert deleted.json()["data"] == {"review_id": rid}
    assert deleted.headers["cache-control"] == "no-store"
    assert client.get(f"/reviews/{rid}").status_code == 404
    assert client.get("/reviews").json()["data"] == {"reviews": [], "total": 0, "max_reviews": 30}
    assert client.delete(f"/reviews/{rid}", headers=ORIGIN).status_code == 404
    with psycopg.connect(review_database) as connection:
        for table in ("calls", "file_references"):
            assert connection.execute(f"SELECT count(*) FROM voice.{table}").fetchone() == (0,)


def test_review_requires_configured_database(stub_identity, provider):
    config = Config(_env_file=None, environment="test")
    with TestClient(
        build_app(config, transport=httpx.MockTransport(provider.handle)),
        base_url="https://localhost",
    ) as browser:
        browser.cookies.set("__Host-session_id", "one")
        response = create(browser)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "storage_unavailable"
