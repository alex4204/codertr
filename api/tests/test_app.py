import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from tests.build_app import build_app


@pytest.fixture
def client() -> TestClient:
    settings = Settings(environment="test", cors_origins=["http://localhost:3000"])
    return TestClient(build_app(settings))


def test_health_returns_liveness(client: TestClient) -> None:
    with client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"success": True, "data": {"status": "healthy"}, "error": None}


def test_allowed_origin_receives_cors_headers(client: TestClient) -> None:
    with client:
        response = client.options(
            "/health",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "GET",
            },
        )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_unknown_origin_is_rejected(client: TestClient) -> None:
    with client:
        response = client.options(
            "/health",
            headers={
                "Origin": "https://untrusted.example",
                "Access-Control-Request-Method": "GET",
            },
        )
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_application_uses_explicit_settings() -> None:
    app = build_app(Settings(app_name="Isolated test API", environment="test"))
    assert app.title == "Isolated test API"


def test_every_response_has_a_request_id_and_no_store(client: TestClient) -> None:
    with client:
        found = client.get("/health")
        missing = client.get("/no-such-route")
    for response in (found, missing):
        assert response.headers["cache-control"] == "no-store"
        assert len(response.headers["x-request-id"]) == 36


def test_oversized_body_is_rejected_on_any_route(client: TestClient) -> None:
    with client:
        response = client.post(
            "/auth/logout",
            headers={"Content-Type": "application/json"},
            content=b"x" * (1024 * 1024 + 1),
        )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "payload_too_large"
    assert response.headers["cache-control"] == "no-store"
