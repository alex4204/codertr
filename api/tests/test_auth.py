from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app

# Run the real browser-origin guard and session lookup (see conftest.py).
REAL_GUARDS = True

HEADERS = {"Origin": "http://localhost:3000", "X-Requested-With": "codertr-web"}


@pytest.mark.parametrize(
    "path", ["/reviews", "/reviews/readiness", f"/reviews/{uuid4()}", "/auth/session"]
)
def test_business_routes_require_cookie_auth(path):
    with TestClient(create_app(Settings(_env_file=None))) as client:
        response = client.get(path, headers={"Authorization": "Bearer ignored"})
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthenticated"
        assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "change",
    [
        {"Origin": "https://attacker.example"},
        {"Origin": "null"},
        {"Origin": "http://evil.localhost:3000"},
        {"Origin": "http://localhost:3000.evil.example"},
        {"Origin": ""},
        {"X-Requested-With": ""},
        {"X-Requested-With": "interview-web"},
        {"Sec-Fetch-Site": "cross-site"},
    ],
)
def test_csrf_rejects_unsafe_browser_requests(change):
    with TestClient(create_app(Settings(_env_file=None))) as client:
        assert client.post("/auth/logout", headers=HEADERS | change).status_code == 403


def test_csrf_content_types_safe_methods_and_cors_preflight():
    with TestClient(create_app(Settings(_env_file=None))) as client:
        assert client.get("/health").status_code == 200
        assert client.get("/auth/logout").status_code == 405
        assert client.post("/auth/logout", headers=HEADERS, content="oops").status_code == 415
        assert (
            client.post(
                "/auth/logout", headers=HEADERS | {"Content-Type": "text/plain"}, content="{}"
            ).status_code
            == 415
        )
        assert client.post("/auth/logout", headers=HEADERS).status_code == 200
        oversized = client.post("/auth/logout", headers=HEADERS, content="a" * (1024 * 1024 + 1))
        assert oversized.status_code == 413
        assert oversized.json()["error"]["code"] == "payload_too_large"
        preflight = {
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-requested-with",
        }
        assert client.options("/auth/github/start", headers=preflight).status_code == 200
        foreign = preflight | {"Origin": "https://attacker.example"}
        assert client.options("/auth/github/start", headers=foreign).status_code == 400


def test_github_start_requires_configuration():
    with TestClient(create_app(Settings(_env_file=None))) as client:
        response = client.post("/auth/github/start", headers=HEADERS)
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "auth_unavailable"


def test_configuration_requires_secure_production_cookies_and_valid_oauth_settings():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production", auth_cookie_secure=False)
    with pytest.raises(ValidationError):
        Settings(_env_file=None, environment="production", cors_origins=["https://example.com"])
    with pytest.raises(ValidationError):
        Settings(_env_file=None, github_token_encryption_key="invalid")
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None, github_oauth_callback_url="https://example.com/auth/github/callback"
        )
    with pytest.raises(ValidationError):
        Settings(_env_file=None, cors_origins=["http://localhost:3000/path"])


def test_openapi_documents_cookie_security_and_no_bearer_scheme():
    with TestClient(create_app(Settings(_env_file=None))) as client:
        schema = client.get("/openapi.json").json()
        schemes = schema["components"]["securitySchemes"]
        assert schemes["Auth"] == {"type": "apiKey", "in": "cookie", "name": "__Host-session_id"}
        assert schema["paths"]["/reviews/readiness"]["get"]["security"] == [{"Auth": []}]
        assert not schema["paths"]["/health"]["get"].get("security")
        assert {path.split("/")[1] for path in schema["paths"]} == {
            "auth",
            "github",
            "health",
            "reviews",
        }
