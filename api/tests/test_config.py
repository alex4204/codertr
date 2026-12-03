from pathlib import Path

from app.config import Config


def test_unprefixed_project_environment_file(tmp_path: Path) -> None:
    env = tmp_path / ".env"
    env.write_text(
        "APP_NAME=Configured API\n"
        "ENVIRONMENT=test\n"
        'CORS_ORIGINS=["http://localhost:3000"]\n'
        "ELEVENLABS_API_KEY=test-api-key\n"
        "GITHUB_OAUTH_CLIENT_ID=test-client-id\n"
        "ELEVENLABS_REALTIME_VOICE=Xb7hH8MSUJpSbSDYk0k2\n"
        "REVIEW_CONCURRENT_CALLS=12\n",
        encoding="utf-8",
    )
    config = Config(_env_file=env)
    assert config.app_name == "Configured API"
    assert config.environment == "test"
    assert config.cors_origins == ["http://localhost:3000"]
    assert config.elevenlabs.api_key is not None
    assert config.elevenlabs.api_key.get_secret_value() == "test-api-key"
    assert config.github.oauth_client_id == "test-client-id"
    assert config.elevenlabs.realtime_voice == "Xb7hH8MSUJpSbSDYk0k2"
    assert config.review.concurrent_calls == 12


def test_process_environment_overrides_project_file(tmp_path: Path, monkeypatch) -> None:
    env = tmp_path / ".env"
    env.write_text("APP_NAME=From file\nREVIEW_CONCURRENT_CALLS=10\n", encoding="utf-8")
    monkeypatch.setenv("APP_NAME", "From process")
    monkeypatch.setenv("REVIEW_CONCURRENT_CALLS", "25")
    config = Config(_env_file=env)
    assert config.app_name == "From process"
    assert config.review.concurrent_calls == 25


def test_blank_optional_credentials_are_unconfigured(tmp_path: Path) -> None:
    env = tmp_path / ".env"
    env.write_text(
        "GITHUB_OAUTH_CLIENT_SECRET=\nELEVENLABS_API_KEY=\n",
        encoding="utf-8",
    )
    config = Config(_env_file=env)
    assert config.elevenlabs.api_key is None
    assert config.github.oauth_client_secret is None
