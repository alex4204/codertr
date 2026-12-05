from time import time
from typing import Any

import httpx
from elevenlabs import (
    AsyncElevenLabs,
    CreateClientSecretRequest,
    ExpiresAfter,
    OpenAiAudioConfigInput,
    OpenAiAudioInputConfigInput,
    OpenAiAudioInputFormat,
    OpenAiAudioInputTranscription,
    OpenAiAudioOutputConfigInput,
    OpenAiAudioOutputFormat,
    OpenAiSessionConfigInput,
    OpenAiTurnDetection,
)
from elevenlabs.core.api_error import ApiError
from elevenlabs.types.open_ai_session_config_input_tools_item import (
    OpenAiSessionConfigInputToolsItem_Function,
)
from pydantic import BaseModel, Field, SecretStr

from app.config import ElevenLabsConfig
from app.utils.errors import AppError

REALTIME_WEBSOCKET_URL = "wss://api.elevenlabs.io/v1/convai/realtime"
CLIENT_SECRET_TTL_SECONDS = 60


class RealtimeCredential(BaseModel):
    value: SecretStr = Field(min_length=1)
    expires_at: int = Field(strict=True, gt=0)
    # The session the credential was issued for, in the provider's wire shape. The browser
    # client resends it on connect, so it must match what FastAPI minted.
    session: dict[str, Any]


def request_failed() -> AppError:
    # Provider details stay out of the message, which reaches the browser.
    return AppError("connection_failed", "The voice call couldn't be started.", 502)


class ElevenLabs:
    """Issue browser credentials for standalone ElevenLabs Realtime sessions."""

    def __init__(
        self, *, config: ElevenLabsConfig, max_duration_seconds: int, client: AsyncElevenLabs
    ) -> None:
        self._config = config
        self._max_duration_seconds = max_duration_seconds
        self._client = client

    @property
    def ready(self) -> bool:
        return bool(self._config.api_key)

    async def create_client_secret(
        self,
        instructions: str,
        tools: list[OpenAiSessionConfigInputToolsItem_Function],
        *,
        voice: str,
    ) -> RealtimeCredential:
        if not self.ready:
            raise AppError(
                "integration_unavailable", "Voice calls aren't set up on this server.", 503
            )
        session = OpenAiSessionConfigInput(
            type="realtime",
            model=self._config.realtime_model,
            instructions=instructions,
            tools=list(tools),
            output_modalities=["audio"],
            max_duration_seconds=self._max_duration_seconds,
            audio=OpenAiAudioConfigInput(
                input=OpenAiAudioInputConfigInput(
                    format=OpenAiAudioInputFormat(type="audio/pcm", rate=24000),
                    transcription=OpenAiAudioInputTranscription(language="en"),
                    turn_detection=OpenAiTurnDetection(
                        type="semantic_vad", eagerness="low", interrupt_response=True
                    ),
                ),
                output=OpenAiAudioOutputConfigInput(
                    format=OpenAiAudioOutputFormat(type="audio/pcm"),
                    voice=voice,
                ),
            ),
        )
        request = CreateClientSecretRequest(
            expires_after=ExpiresAfter(anchor="created_at", seconds=CLIENT_SECRET_TTL_SECONDS),
            session=session,
        )
        try:
            response = await self._client.conversational_ai.realtime.create_client_secret(
                request=request,
                request_options={"max_retries": 0, "timeout_in_seconds": 10},
            )
            credential = RealtimeCredential(
                value=response.value,
                expires_at=response.expires_at,
                session=session.model_dump(mode="json", by_alias=True, exclude_none=True),
            )
        except (ApiError, httpx.HTTPError, ValueError):
            raise request_failed() from None
        if credential.expires_at <= time():
            raise request_failed()
        return credential
