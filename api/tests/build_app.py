import httpx
import pytest
from fastapi import FastAPI
from pydantic import SecretStr
from pydantic_ai.models import Model

from app import main
from app.config import Settings
from app.integrations.llm import llm


def build_app(
    settings: Settings,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
    model: Model | None = None,
) -> FastAPI:
    """create_app with test settings, GitHub and ElevenLabs on `transport`, and `model` as the
    summary LLM. The app reads all three while it is built, so the patches end there."""
    real_client = httpx.AsyncClient
    with pytest.MonkeyPatch.context() as patch:
        if model is not None:
            settings = settings.model_copy(update={"anthropic_api_key": SecretStr("test-key")})
            patch.setattr(llm, "infer_model", lambda *_: model)
        if transport is not None:
            patch.setattr(
                httpx, "AsyncClient", lambda **options: real_client(**options, transport=transport)
            )
        patch.setattr(main, "get_config", lambda: settings)
        return main.create_app()
