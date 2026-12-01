from pathlib import Path

from app.config import Settings


def test_unprefixed_project_environment_file(tmp_path: Path) -> None:
    env = tmp_path / ".env"
    env.write_text(
        "APP_NAME=Configured API\n"
        "ENVIRONMENT=test\n"
        'CORS_ORIGINS=["http://localhost:3000"]\n'
        "ELEVENLABS_API_KEY=test-api-key\n"
        "GITHUB_OAUTH_CLIENT_ID=test-client-id\n"
        "ELEVENLABS_REALTIME_VOICE=Xb7hH8MSUJpSbSDYk0k2\n"
        "CONCURRENT_REVIEWS=12\n",
        encoding="utf-8",
    )
    settings = Settings(_env_file=env)
    assert settings.app_name == "Configured API"
    assert settings.environment == "test"
    assert settings.cors_origins == ["http://localhost:3000"]
    assert settings.elevenlabs_api_key is not None
    assert settings.elevenlabs_api_key.get_secret_value() == "test-api-key"
    assert settings.github_oauth_client_id == "test-client-id"
    assert settings.elevenlabs_realtime_voice == "Xb7hH8MSUJpSbSDYk0k2"
    assert settings.concurrent_reviews == 12


def test_process_environment_overrides_project_file(tmp_path: Path, monkeypatch) -> None:
    env = tmp_path / ".env"
    env.write_text("APP_NAME=From file\nCONCURRENT_REVIEWS=10\n", encoding="utf-8")
    monkeypatch.setenv("APP_NAME", "From process")
    monkeypatch.setenv("CONCURRENT_REVIEWS", "25")
    settings = Settings(_env_file=env)
    assert settings.app_name == "From process"
    assert settings.concurrent_reviews == 25


def test_blank_optional_credentials_are_unconfigured(tmp_path: Path) -> None:
    env = tmp_path / ".env"
    env.write_text(
        "GITHUB_OAUTH_CLIENT_SECRET=\nELEVENLABS_API_KEY=\n",
        encoding="utf-8",
    )
    settings = Settings(_env_file=env)
    assert settings.elevenlabs_api_key is None
    assert settings.github_oauth_client_secret is None
