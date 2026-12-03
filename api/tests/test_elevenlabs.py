import asyncio
import json
from time import time

import httpx
import pytest
from elevenlabs import AsyncElevenLabs
from elevenlabs.types.open_ai_session_config_input_tools_item import (
    OpenAiSessionConfigInputToolsItem_Function,
)
from pydantic import SecretStr

from app.config import ElevenLabsConfig
from app.integrations.elevenlabs.elevenlabs import ElevenLabs
from app.utils.errors import AppError


async def issue(handler, key="test-key"):
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        elevenlabs = ElevenLabs(
            config=ElevenLabsConfig(api_key=SecretStr(key) if key else None),
            max_duration_seconds=600,
            client=AsyncElevenLabs(api_key=key or "unused", httpx_client=client),
        )
        return await elevenlabs.create_client_secret(
            "Review the pinned repository in English.",
            [OpenAiSessionConfigInputToolsItem_Function(name="list_files")],
            voice="nPczCjzI2devNBz1zQrb",
        )


def test_issues_realtime_credential_without_a_hosted_agent():
    expiry = int(time()) + 60

    def handle(request):
        assert str(request.url) == "https://api.elevenlabs.io/v1/convai/realtime/client_secrets"
        assert request.headers["xi-api-key"] == "test-key"
        body = json.loads(request.content)
        assert body["expires_after"] == {"anchor": "created_at", "seconds": 60}
        session = body["session"]
        assert "agent_id" not in session
        assert session["model"] == "eleven_realtime_v1_mini"
        assert session["max_duration_seconds"] == 600
        assert session["audio"]["input"]["turn_detection"]["eagerness"] == "low"
        assert session["tools"][0]["name"] == "list_files"
        return httpx.Response(200, json={"value": "ephemeral-test-secret", "expires_at": expiry})

    credential = asyncio.run(issue(handle))
    assert credential.value.get_secret_value() == "ephemeral-test-secret"
    assert credential.expires_at == expiry
    assert "ephemeral-test-secret" not in repr(credential)


@pytest.mark.parametrize(
    "status, body",
    [
        (503, {"error": "provider-detail"}),
        (200, {"value": "provider-detail", "expires_at": 1}),
        (200, {"value": None, "expires_at": "invalid"}),
    ],
)
def test_rejects_provider_failure_or_bad_credentials_without_retry(status, body):
    calls = 0

    def handle(request):
        nonlocal calls
        calls += 1
        return httpx.Response(status, json=body)

    with pytest.raises(AppError) as failure:
        asyncio.run(issue(handle))
    assert failure.value.code == "connection_failed"
    assert "provider-detail" not in failure.value.message
    assert calls == 1


def test_requires_configured_key():
    with pytest.raises(AppError) as failure:
        asyncio.run(issue(lambda request: pytest.fail("Unexpected network request"), key=None))
    assert failure.value.code == "integration_unavailable"
