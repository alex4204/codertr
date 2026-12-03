import pydantic_ai
from pydantic import SecretStr
from pydantic_ai import Agent, NativeOutput
from pydantic_ai.models import Model, infer_model
from pydantic_ai.providers import Provider, infer_provider_class

from app.config import Settings

# The API owns its output, so no first-run banner in the server's terminal.
pydantic_ai.BANNER_ENABLED = False


class TextModel:
    """A text model for writing tasks, through Pydantic AI so the provider is a setting.

    `SUMMARY_MODEL` names it as `provider:model`, such as `anthropic:claude-haiku-5-5`. Without
    that provider's key, such as `ANTHROPIC_API_KEY`, the model is not ready."""

    def __init__(self, *, settings: Settings, model: Model | None = None) -> None:
        # Another provider needs its key setting here, and its Pydantic AI extra installed.
        keys: dict[str, SecretStr | None] = {"anthropic": settings.anthropic_api_key}
        key = keys.get(settings.summary_model.partition(":")[0])
        if model is None and key is not None:

            def provider(name: str) -> Provider[object]:
                # Each provider class takes api_key, but their abstract base does not declare it.
                return infer_provider_class(name)(api_key=key.get_secret_value())  # type: ignore[call-arg]

            model = infer_model(settings.summary_model, provider)
        self._model = model

    @property
    def ready(self) -> bool:
        return self._model is not None

    async def write[T](self, output_type: type[T], *, instructions: str, prompt: str) -> T:
        """Ask the model for one structured answer, validated against `output_type`."""
        if self._model is None:
            raise RuntimeError("No text model is configured")
        agent = Agent(self._model, output_type=NativeOutput(output_type), instructions=instructions)
        result = await agent.run(prompt)
        return result.output
