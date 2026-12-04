from typing import Literal, Self

from pydantic import BaseModel, Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class AuthConfig(BaseModel):
    """Sign-in sessions. AUTH_*"""

    cookie_secure: bool = True
    session_seconds: int = 28800

    @property
    def session_cookie(self) -> str:
        return "__Host-session_id" if self.cookie_secure else "session_id"

    @property
    def sign_in_cookie(self) -> str:
        """Binds a GitHub sign-in attempt to the browser that started it."""
        return "__Host-github_oauth" if self.cookie_secure else "github_oauth"


class GitHubConfig(BaseModel):
    """The GitHub App users sign in with, and the key their GitHub tokens are stored under.
    GITHUB_*"""

    oauth_client_id: str | None = None
    oauth_client_secret: SecretStr | None = None
    oauth_callback_url: str | None = None
    token_encryption_key: SecretStr | None = None
    # The app's URL name, as in github.com/apps/<slug>, where users pick its repositories.
    app_slug: str | None = None


class ElevenLabsConfig(BaseModel):
    """The voice provider. ELEVENLABS_*"""

    api_key: SecretStr | None = None
    realtime_model: Literal["eleven_realtime_v1_mini", "eleven_realtime_v1_max"] = (
        "eleven_realtime_v1_mini"
    )
    # The default reviewer voice, as an ElevenLabs voice ID. It must be one of the offered voices.
    realtime_voice: str = "nPczCjzI2devNBz1zQrb"


class ReviewConfig(BaseModel):
    """Limits on voice reviews. REVIEW_*"""

    # At most two hours, which the transcript's turn times are bounded by.
    max_duration_seconds: int = Field(default=600, gt=0, le=7200)
    concurrent_calls: int = 5
    # Minutes all users together may talk per UTC day.
    daily_voice_minutes: int = 60


class LLMConfig(BaseModel):
    """The LLM for writing tasks such as review summaries, as provider:model. LLM_*"""

    model: str = "anthropic:claude-haiku-5-5"


class Config(BaseSettings):
    """The API's config, from the environment or its .env file.

    Each section reads the variables named with its prefix, so `AUTH_COOKIE_SECURE` is
    `auth.cookie_secure`. Services get only the section they use."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        env_nested_delimiter="_",
        env_nested_max_split=1,
        extra="ignore",
    )

    app_name: str = "CodeRTR API"
    environment: Literal["development", "test", "production"] = "development"
    cors_origins: list[str] = ["http://localhost:3000"]
    # Addresses allowed to report the visitor's IP in X-Forwarded-For, such as the Next.js server.
    trusted_proxy_ips: list[str] = ["127.0.0.1"]
    database_url: SecretStr | None = None
    anthropic_api_key: SecretStr | None = None

    auth: AuthConfig = AuthConfig()
    github: GitHubConfig = GitHubConfig()
    elevenlabs: ElevenLabsConfig = ElevenLabsConfig()
    review: ReviewConfig = ReviewConfig()
    llm: LLMConfig = LLMConfig()

    @property
    def llm_api_key(self) -> SecretStr | None:
        """The key for the LLM's provider. Another provider needs its key added here."""
        keys = {"anthropic": self.anthropic_api_key}
        return keys.get(self.llm.model.partition(":")[0])

    @model_validator(mode="after")
    def require_production_auth(self) -> Self:
        """Production must use secure cookies and have everything GitHub sign-in needs."""
        github = self.github
        if self.environment == "production" and not (
            self.auth.cookie_secure
            and self.database_url
            and github.oauth_client_id
            and github.oauth_client_secret
            and github.oauth_callback_url
            and github.token_encryption_key
        ):
            raise ValueError("Production needs secure cookies and complete GitHub sign-in settings")
        return self


def get_config() -> Config:
    return Config()
