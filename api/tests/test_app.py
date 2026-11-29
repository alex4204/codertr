import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def client() -> TestClient:
    settings = Settings(environment="test", cors_origins=["http://localhost:3000"])
    return TestClient(create_app(settings))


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
    app = create_app(Settings(app_name="Isolated test API", environment="test"))
    assert app.title == "Isolated test API"
