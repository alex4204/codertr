from functools import lru_cache
from typing import Literal, Self
from urllib.parse import urlsplit

from cryptography.fernet import Fernet
from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from the environment or the API's .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
        frozen=True,
    )

    app_name: str = Field(default="CodeRTR API", min_length=1)
    environment: Literal["development", "test", "production"] = "development"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])
    # Addresses allowed to report the visitor's IP in X-Forwarded-For, such as the Next.js server.
    trusted_proxy_ips: list[str] = Field(default_factory=lambda: ["127.0.0.1"])

    database_url: SecretStr | None = None
    auth_cookie_secure: bool = True
    auth_session_seconds: int = Field(default=28800, ge=300, le=604800)
    github_oauth_client_id: str | None = None
    github_oauth_client_secret: SecretStr | None = None
    github_oauth_callback_url: str | None = None
    github_token_encryption_key: SecretStr | None = None
    # The GitHub App's URL name, for the link where users choose which repositories it can read.
    # A slug is lowercase letters, digits and hyphens, as in github.com/apps/<slug>.
    github_app_slug: str | None = Field(default=None, pattern=r"^[a-z0-9][a-z0-9-]{0,99}$")

    elevenlabs_api_key: SecretStr | None = None
    elevenlabs_realtime_model: Literal["eleven_realtime_v1_mini", "eleven_realtime_v1_max"] = (
        "eleven_realtime_v1_mini"
    )
    # The default reviewer voice, as an ElevenLabs voice ID. It must be one of the offered voices.
    elevenlabs_realtime_voice: str = Field(default="nPczCjzI2devNBz1zQrb", min_length=1)
    review_max_duration_seconds: int = Field(default=600, ge=60, le=7200)
    concurrent_reviews: int = Field(default=5, ge=1, le=100)
    # ElevenLabs minutes all users together may use per UTC day.
    daily_voice_minutes: int = Field(default=60, ge=1, le=100_000)
    # The text model that writes review summaries, as provider:model, and that provider's key.
    # Without a key, reviews have no summary.
    summary_model: str = Field(default="anthropic:claude-haiku-5-5", min_length=3)
    summary_api_key: SecretStr | None = None

    @property
    def auth_cookie_name(self) -> str:
        return "__Host-session_id" if self.auth_cookie_secure else "session_id"

    @property
    def github_oauth_cookie_name(self) -> str:
        return "__Host-github_oauth" if self.auth_cookie_secure else "github_oauth"

    @field_validator("github_token_encryption_key")
    @classmethod
    def validate_encryption_key(cls, key: SecretStr | None) -> SecretStr | None:
        if key is not None:
            try:
                Fernet(key.get_secret_value())
            except ValueError:
                raise ValueError("GITHUB_TOKEN_ENCRYPTION_KEY must be a valid Fernet key") from None
        return key

    @model_validator(mode="after")
    def validate_auth(self) -> Self:
        for origin in self.cors_origins:
            parsed = urlsplit(origin)
            if (
                parsed.scheme not in {"http", "https"}
                or not parsed.netloc
                or parsed.username
                or parsed.password
                or parsed.path
                or parsed.query
                or parsed.fragment
            ):
                raise ValueError("CORS_ORIGINS must be exact origins without paths")
            if self.environment == "production" and parsed.scheme != "https":
                raise ValueError("Production frontend origins require HTTPS")
        if self.github_oauth_callback_url:
            callback = urlsplit(self.github_oauth_callback_url)
            origin = f"{callback.scheme}://{callback.netloc}"
            if (
                origin not in self.cors_origins
                or callback.path != "/auth/github/callback"
                or callback.query
                or callback.fragment
            ):
                raise ValueError(
                    "GITHUB_OAUTH_CALLBACK_URL must be /auth/github/callback on an allowed origin"
                )
        if self.environment == "production":
            if not self.auth_cookie_secure:
                raise ValueError("Production requires secure cookies")
            if not all(
                (
                    self.database_url,
                    self.github_oauth_client_id,
                    self.github_oauth_client_secret,
                    self.github_oauth_callback_url,
                    self.github_token_encryption_key,
                )
            ):
                raise ValueError("Production GitHub authentication configuration is incomplete")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
