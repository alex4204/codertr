"""GitHub OAuth and session regressions against a disposable PostgreSQL database."""

import asyncio
import base64
import hashlib
from datetime import UTC, datetime
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import httpx
import psycopg
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import AuthConfig
from app.database import Database
from app.integrations.github.github_oauth import GitHubOAuth
from app.services.auth.auth import AuthService, token_hash
from app.utils.errors import AppError
from app.utils.transaction import transaction_factory
from tests.build_app import build_app
from tests.test_auth import HEADERS

# Run the real browser-origin guard and session lookup (see conftest.py).
REAL_GUARDS = True

SESSION_COOKIE = "__Host-session_id"
OAUTH_COOKIE = "__Host-github_oauth"
START = "/auth/github/start"
CALLBACK = "/auth/github/callback"
REPO = {"mode": "repo", "repo_url": "https://github.com/demo/project"}


class Provider:
    def __init__(self):
        self.exchanges = []
        self.repo_tokens = []
        self.login = "octocat"
        self.token_expiry = 28800
        self.revoked = set()

    def handle(self, request):
        url = request.url
        if url.host == "github.com" and url.path == "/login/oauth/access_token":
            assert request.method == "POST"
            data = parse_qs(request.content.decode())
            self.exchanges.append(data)
            assert data["client_id"] == ["test-client"]
            assert data["client_secret"] == ["test-client-secret"]
            assert data["redirect_uri"] == ["http://localhost:3000/auth/github/callback"]
            assert len(data["code_verifier"][0]) == 43
            code = data["code"][0]
            if code == "bad-code":
                return httpx.Response(200, json={"error": "bad_verification_code"})
            return httpx.Response(
                200,
                json={
                    "access_token": f"ghu_{code}",
                    "expires_in": self.token_expiry,
                    "refresh_token": "ghr_should_not_be_stored",
                    "token_type": "bearer",
                },
            )
        assert url.host == "api.github.com"
        credential = request.headers["Authorization"]
        if url.path == "/user":
            user_id = 22 if credential == "Bearer ghu_two" else 11
            return httpx.Response(
                200,
                json={"id": user_id, "login": "hubot" if user_id == 22 else self.login},
            )
        self.repo_tokens.append(credential)
        if credential in self.revoked:
            return httpx.Response(401)
        if url.path == "/repos/demo/project":
            return httpx.Response(
                200,
                json={
                    "id": 2,
                    "full_name": "demo/project",
                    "private": False,
                    "default_branch": "main",
                },
            )
        assert url.path == "/repos/demo/project/branches/main"
        return httpx.Response(200, json={"commit": {"sha": "a" * 40}})


@pytest.fixture
def config(postgres, oauth_config):
    with psycopg.connect(postgres) as connection:
        connection.execute(
            "TRUNCATE auth.sessions, auth.github_oauth_attempts, "
            "auth.rate_limits, auth.users CASCADE"
        )
    return oauth_config.model_copy(update={"database_url": SecretStr(postgres)})


@pytest.fixture
def provider():
    return Provider()


@pytest.fixture
def browser(config, provider):
    def app():
        return TestClient(
            build_app(config, transport=httpx.MockTransport(provider.handle)),
            base_url="https://localhost",
        )

    return app


def begin(client):
    response = client.post(START, headers=HEADERS)
    assert response.status_code == 200, response.text
    query = parse_qs(urlsplit(response.json()["data"]["authorization_url"]).query)
    return response, {key: values[0] for key, values in query.items()}


def finish(client, state, code="one", *, headers=HEADERS):
    return client.post(CALLBACK, headers=headers, json={"state": state, "code": code})


def log_in(client, code="one"):
    _, query = begin(client)
    response = finish(client, query["state"], code)
    assert response.status_code == 200, response.text
    return response.json()["data"]


def test_cookie_and_pkce_contract_and_session_survives_restart(browser, config, provider, postgres):
    with browser() as first:
        start, query = begin(first)
        setting = start.headers["Set-Cookie"]
        assert setting.startswith(f"{OAUTH_COOKIE}=")
        assert all(
            flag in setting
            for flag in ("HttpOnly", "Secure", "SameSite=lax", "Max-Age=300", "Path=/")
        )
        assert "Domain=" not in setting
        nonce = first.cookies[OAUTH_COOKIE]
        assert query["code_challenge_method"] == "S256"
        assert query["client_id"] == "test-client"
        with psycopg.connect(postgres) as connection:
            row = connection.execute(
                "SELECT state_hash, nonce_hash, pkce_verifier FROM auth.github_oauth_attempts"
            ).fetchone()
            assert row[:2] == (token_hash(query["state"]), token_hash(nonce))
        result = finish(first, query["state"])
        assert result.status_code == 200, result.text
        cookies = result.headers.get_list("Set-Cookie")
        assert len(cookies) == 2
        assert any(
            cookie.startswith(f"{OAUTH_COOKIE}=") and "Max-Age=0" in cookie for cookie in cookies
        )
        session_cookie = next(
            cookie for cookie in cookies if cookie.startswith(f"{SESSION_COOKIE}=")
        )
        assert all(
            flag in session_cookie for flag in ("HttpOnly", "Secure", "SameSite=strict", "Path=/")
        )
        assert "Domain=" not in session_cookie
        raw_session = first.cookies[SESSION_COOKIE]
        assert raw_session not in result.text and "ghu_one" not in result.text
        session = result.json()["data"]
        assert session["user"]["github_login"] == "octocat"
        verifier = provider.exchanges[0]["code_verifier"][0].encode()
        assert verifier not in row[2]
        assert (
            base64.urlsafe_b64encode(hashlib.sha256(verifier).digest()).rstrip(b"=").decode()
            == query["code_challenge"]
        )
    with psycopg.connect(postgres) as connection:
        stored = connection.execute(
            "SELECT token_hash, github_token_ciphertext FROM auth.sessions"
        ).fetchone()
        assert stored[0] == token_hash(raw_session)
        assert b"ghu_one" not in stored[1]
        cipher = Fernet(config.github.token_encryption_key.get_secret_value())
        assert cipher.decrypt(stored[1]) == b"ghu_one"
    with browser() as second:
        second.cookies.set(SESSION_COOKIE, raw_session)
        assert second.get("/auth/session").json()["data"] == session
        assert second.post("/auth/logout", headers=HEADERS).status_code == 200
        second.cookies.set(SESSION_COOKIE, raw_session)
        assert second.get("/auth/session").status_code == 401


def test_wrong_state_and_wrong_browser_never_call_github(browser, provider):
    with browser() as original, browser() as other:
        _, query = begin(original)
        state = query["state"]
        assert finish(other, state).json()["error"]["code"] == "invalid_oauth_attempt"
        nonce = original.cookies[OAUTH_COOKIE]
        other.cookies.set(OAUTH_COOKIE, "x" * 43)
        assert finish(other, state).status_code == 400
        assert finish(original, "x" * 43).status_code == 400
        assert not provider.exchanges
        assert original.cookies[OAUTH_COOKIE] == nonce
        assert finish(original, state).status_code == 200
        replay_headers = HEADERS | {"Cookie": f"{OAUTH_COOKIE}={nonce}"}
        assert finish(original, state, headers=replay_headers).status_code == 400
        assert len(provider.exchanges) == 1


def test_plain_http_development_cookie_names(config, provider):
    local = config.model_copy(update={"auth": AuthConfig(cookie_secure=False)})
    with TestClient(
        build_app(local, transport=httpx.MockTransport(provider.handle)),
        base_url="http://localhost",
    ) as client:
        start, query = begin(client)
        assert start.headers["Set-Cookie"].startswith("github_oauth=")
        assert "Secure" not in start.headers["Set-Cookie"]
        result = finish(client, query["state"])
        assert result.status_code == 200
        assert any(
            cookie.startswith("session_id=") and "Secure" not in cookie
            for cookie in result.headers.get_list("Set-Cookie")
        )
        assert client.get("/auth/session").status_code == 200


def test_denial_and_bad_exchange_consume_attempt(browser, provider):
    with browser() as client:
        _, query = begin(client)
        nonce = client.cookies[OAUTH_COOKIE]
        denied = client.post(
            CALLBACK,
            headers=HEADERS,
            json={"state": query["state"], "error": "access_denied"},
        )
        assert denied.json()["error"]["code"] == "github_oauth_denied"
        replay_headers = HEADERS | {"Cookie": f"{OAUTH_COOKIE}={nonce}"}
        assert finish(client, query["state"], headers=replay_headers).status_code == 400
        assert not provider.exchanges
        assert client.get("/auth/session").status_code == 401
        _, query = begin(client)
        response = finish(client, query["state"], "bad-code")
        assert response.status_code == 502
        assert response.json()["error"]["code"] == "github_oauth_failed"
        assert "bad_verification_code" not in response.text


def test_claims_oauth_attempt_once_across_database_connections(config, provider):
    async def run():
        databases = (Database(config.database_url), Database(config.database_url))
        try:
            async with httpx.AsyncClient(transport=httpx.MockTransport(provider.handle)) as client:
                services = [
                    AuthService(
                        transaction=transaction_factory(db),
                        config=config.auth,
                        token_encryption_key=config.github.token_encryption_key,
                        oauth=GitHubOAuth(client=client, config=config.github),
                    )
                    for db in databases
                ]
                url, nonce = await services[0].begin_sign_in("127.0.0.1", None)
                state = parse_qs(urlsplit(url).query)["state"][0]
                outcomes = await asyncio.gather(
                    *(service.finish_sign_in("one", state, nonce) for service in services),
                    return_exceptions=True,
                )
                assert sum(isinstance(result, tuple) for result in outcomes) == 1
                errors = [result for result in outcomes if isinstance(result, AppError)]
                assert [error.code for error in errors] == ["invalid_oauth_attempt"]
        finally:
            for database in databases:
                await database.close()

    asyncio.run(run())
    assert len(provider.exchanges) == 1


def test_rename_rotates_browser_session_and_logout(browser, provider):
    with browser() as first, browser() as other:
        old = log_in(first)
        previous_cookie = first.cookies[SESSION_COOKIE]
        log_in(other)
        other_token = other.cookies[SESSION_COOKIE]
        provider.login = "renamed"
        _, query = begin(first)
        result = finish(
            first,
            query["state"],
            headers=HEADERS | {"Cookie": f"{OAUTH_COOKIE}={first.cookies[OAUTH_COOKIE]}"},
        )
        assert result.status_code == 200
        new = result.json()["data"]
        assert new["user"] == {"id": old["user"]["id"], "github_login": "renamed"}
        # Replace, not add: the test client keeps a cookie set without a domain beside the
        # server's own.
        other.cookies.delete(SESSION_COOKIE)
        other.cookies.set(SESSION_COOKIE, previous_cookie)
        assert other.get("/auth/session").status_code == 401
        other.cookies.delete(SESSION_COOKIE)
        other.cookies.set(SESSION_COOKIE, other_token)
        assert other.get("/auth/session").status_code == 200
        assert first.post("/auth/logout", headers=HEADERS).status_code == 200
        assert first.get("/auth/session").status_code == 401
        assert other.get("/auth/session").status_code == 200


def test_expiry_disabled_accounts_and_cleanup(browser, provider, config, postgres):
    with browser() as client:
        _, query = begin(client)
        with psycopg.connect(postgres) as connection:
            connection.execute("UPDATE auth.github_oauth_attempts SET expires_at = now()")
        assert finish(client, query["state"]).status_code == 400
        assert not provider.exchanges
        provider.token_expiry = 120
        identity = log_in(client)
        deadline = datetime.fromisoformat(identity["expires_at"])
        assert 0 < (deadline - datetime.now(UTC)).total_seconds() <= 120
        with psycopg.connect(postgres) as connection:
            connection.execute("UPDATE auth.users SET disabled_at = now()")
        assert client.get("/auth/session").status_code == 401
        _, query = begin(client)
        assert finish(client, query["state"]).status_code == 401
        with psycopg.connect(postgres) as connection:
            connection.execute("UPDATE auth.users SET disabled_at = NULL")
            connection.execute("UPDATE auth.sessions SET expires_at = now()")
            connection.execute("UPDATE auth.rate_limits SET expires_at = now()")
        assert client.get("/auth/session").status_code == 401

    async def cleanup():
        database = Database(config.database_url)
        try:
            async with httpx.AsyncClient() as client:
                oauth = GitHubOAuth(client=client, config=config.github)
                await AuthService(
                    transaction=transaction_factory(database),
                    config=config.auth,
                    token_encryption_key=config.github.token_encryption_key,
                    oauth=oauth,
                ).clean_up_expired()
        finally:
            await database.close()

    asyncio.run(cleanup())
    with psycopg.connect(postgres) as connection:
        assert connection.execute("SELECT count(*) FROM auth.sessions").fetchone() == (0,)
        assert connection.execute("SELECT count(*) FROM auth.github_oauth_attempts").fetchone() == (
            0,
        )
        assert connection.execute("SELECT count(*) FROM auth.rate_limits").fetchone() == (0,)


def test_starts_share_a_database_rate_limit(browser, postgres, monkeypatch):
    monkeypatch.setattr("app.services.auth.auth.SIGN_IN_START_LIMIT", 2)
    monkeypatch.setattr("app.services.auth.auth.SIGN_IN_WINDOW_SECONDS", 3600)
    with browser() as first, browser() as other:
        begin(first)
        begin(first)
        denied = other.post(START, headers=HEADERS)
        assert denied.status_code == 429
        assert denied.json()["error"]["code"] == "rate_limited"
        assert denied.headers["Retry-After"] == "60"
    with psycopg.connect(postgres) as connection:
        assert connection.execute("SELECT count(*) FROM auth.github_oauth_attempts").fetchone() == (
            2,
        )


def test_rate_limit_keys_on_the_visitor_ip_reported_by_a_trusted_proxy(
    config, provider, monkeypatch
):
    monkeypatch.setattr("app.services.auth.auth.SIGN_IN_START_LIMIT", 1)
    monkeypatch.setattr("app.services.auth.auth.SIGN_IN_WINDOW_SECONDS", 3600)

    def start(client, ip):
        return client.post(START, headers=HEADERS | {"X-Forwarded-For": ip}).status_code

    # TestClient connects from "testclient", so trusting it stands in for the Next.js server.
    trusted = config.model_copy(update={"trusted_proxy_ips": ["testclient"]})
    transport = httpx.MockTransport(provider.handle)
    with TestClient(
        build_app(trusted, transport=transport), base_url="https://localhost"
    ) as client:
        assert [start(client, "203.0.113.1"), start(client, "203.0.113.2")] == [200, 200]
        assert start(client, "203.0.113.1") == 429
    # An untrusted peer's header is ignored, so its forged addresses share its own bucket.
    with TestClient(build_app(config, transport=transport), base_url="https://localhost") as client:
        assert [start(client, "198.51.100.1"), start(client, "198.51.100.2")] == [200, 429]


def test_reviews_use_real_sessions_and_per_user_tokens(browser, provider):
    with browser() as first, browser() as second:
        log_in(first)
        log_in(second, "two")
        created = []
        for client in (first, second):
            response = client.post(
                "/reviews", json=REPO, headers=HEADERS | {"Idempotency-Key": str(uuid4())}
            )
            assert response.status_code == 201, response.text
            created.append(response.json()["data"]["review"])
        assert provider.repo_tokens == ["Bearer ghu_one"] * 2 + ["Bearer ghu_two"] * 2
        assert first.get("/reviews").json()["data"]["reviews"] == [created[0]]
        assert second.get("/reviews").json()["data"]["reviews"] == [created[1]]
        assert second.get(f"/reviews/{created[0]['id']}").status_code == 404
        provider.revoked.add("Bearer ghu_one")
        response = first.get(f"/reviews/{created[0]['id']}/tree")
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "github_reauthorization_required"
