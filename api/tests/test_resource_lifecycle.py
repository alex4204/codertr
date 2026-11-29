from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import Settings
from app.main import create_app


def test_shared_transport_is_used_and_closed_on_shutdown(review_database: str) -> None:
    class TrackingTransport(httpx.AsyncBaseTransport):
        def __init__(self) -> None:
            self.requests = 0
            self.closed = False

        async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
            self.requests += 1
            if request.url.path == "/repos/example/project":
                return httpx.Response(
                    200,
                    json={
                        "id": 1,
                        "full_name": "example/project",
                        "private": False,
                        "default_branch": "main",
                    },
                )
            assert request.url.path == "/repos/example/project/branches/main"
            return httpx.Response(200, json={"commit": {"sha": "a" * 40}})

        async def aclose(self) -> None:
            self.closed = True

    transport = TrackingTransport()
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=SecretStr(review_database),
    )
    app = create_app(settings, transport=transport)
    with TestClient(app) as client:
        response = client.post(
            "/reviews",
            headers={"Idempotency-Key": str(uuid4())},
            json={"mode": "repo", "repo_url": "https://github.com/example/project"},
        )
        assert response.status_code == 201
        assert transport.requests == 2
        assert not transport.closed
        assert not hasattr(app.state, "reviews")
    assert transport.closed
