from typing import Literal, Self

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings from the environment or the API's .env file."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", env_ignore_empty=True, extra="ignore"
    )

    app_name: str = "CodeRTR API"
    environment: Literal["development", "test", "production"] = "development"
    cors_origins: list[str] = ["http://localhost:3000"]
    # Addresses allowed to report the visitor's IP in X-Forwarded-For, such as the Next.js server.
    trusted_proxy_ips: list[str] = ["127.0.0.1"]

    database_url: SecretStr | None = None
    auth_cookie_secure: bool = True
    auth_session_seconds: int = 28800
    github_oauth_client_id: str | None = None
    github_oauth_client_secret: SecretStr | None = None
    github_oauth_callback_url: str | None = None
    github_token_encryption_key: SecretStr | None = None
    # The GitHub App's URL name, as in github.com/apps/<slug>, where users pick its repositories.
    github_app_slug: str | None = None

    elevenlabs_api_key: SecretStr | None = None
    elevenlabs_realtime_model: Literal["eleven_realtime_v1_mini", "eleven_realtime_v1_max"] = (
        "eleven_realtime_v1_mini"
    )
    # The default reviewer voice, as an ElevenLabs voice ID. It must be one of the offered voices.
    elevenlabs_realtime_voice: str = "nPczCjzI2devNBz1zQrb"
    review_max_duration_seconds: int = 600
    concurrent_reviews: int = 5
    # ElevenLabs minutes all users together may use per UTC day.
    daily_voice_minutes: int = 60
    # The LLM that writes review summaries, as provider:model. Without its provider's key,
    # reviews have no summary.
    summary_model: str = "anthropic:claude-haiku-5-5"
    anthropic_api_key: SecretStr | None = None

    @property
    def auth_cookie_name(self) -> str:
        return "__Host-session_id" if self.auth_cookie_secure else "session_id"

    @property
    def github_oauth_cookie_name(self) -> str:
        return "__Host-github_oauth" if self.auth_cookie_secure else "github_oauth"

    @model_validator(mode="after")
    def require_production_auth(self) -> Self:
        """Production must use secure cookies and have everything GitHub sign-in needs."""
        if self.environment == "production" and not (
            self.auth_cookie_secure
            and self.database_url
            and self.github_oauth_client_id
            and self.github_oauth_client_secret
            and self.github_oauth_callback_url
            and self.github_token_encryption_key
        ):
            raise ValueError("Production needs secure cookies and complete GitHub sign-in settings")
        return self


def get_config() -> Settings:
    return Settings()
