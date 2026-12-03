import pydantic_ai
from pydantic import SecretStr
from pydantic_ai import Agent, NativeOutput
from pydantic_ai.models import Model, infer_model
from pydantic_ai.providers import Provider, infer_provider_class

# The API owns its output, so no first-run banner in the server's terminal.
pydantic_ai.BANNER_ENABLED = False


class LLM:
    """A large language model for writing tasks, through Pydantic AI so the provider is a setting.

    `model` is `provider:model`, such as `anthropic:claude-haiku-5-5`, and `api_key` is that
    provider's key. Without a key the model is not ready. Another provider also needs its
    Pydantic AI extra installed."""

    def __init__(self, *, model: str, api_key: SecretStr | None) -> None:
        self._model: Model | None = None
        if api_key is not None:
            key = api_key.get_secret_value()

            def provider(name: str) -> Provider[object]:
                # Each provider class takes api_key, but their abstract base does not declare it.
                return infer_provider_class(name)(api_key=key)  # type: ignore[call-arg]

            self._model = infer_model(model, provider)

    @property
    def ready(self) -> bool:
        return self._model is not None

    async def write[T](self, output_type: type[T], *, instructions: str, prompt: str) -> T:
        """Ask the model for one structured answer, validated against `output_type`."""
        if self._model is None:
            raise RuntimeError("No LLM is configured")
        agent = Agent(self._model, output_type=NativeOutput(output_type), instructions=instructions)
        result = await agent.run(prompt)
        return result.output
