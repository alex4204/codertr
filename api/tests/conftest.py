import os
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path
from unittest.mock import patch
from uuid import UUID, uuid4

import psycopg
import pytest
from cryptography.fernet import Fernet
from psycopg import sql
from pydantic import SecretStr
from sqlalchemy.engine import make_url

from app.config import Config, GitHubConfig
from app.services.auth.auth import AuthService, Identity


@pytest.fixture
def oauth_config():
    return Config(
        _env_file=None,
        environment="test",
        github=GitHubConfig(
            oauth_client_id="test-client",
            oauth_client_secret=SecretStr("test-client-secret"),
            oauth_callback_url="http://localhost:3000/auth/github/callback",
            token_encryption_key=SecretStr(Fernet.generate_key().decode()),
        ),
    )


async def allow_any_origin() -> None:
    return None


@pytest.fixture(autouse=True)
def authenticated_feature_tests(request):
    """Stub sign-in and the browser-origin guard, unless a module sets REAL_GUARDS = True."""
    if getattr(request.module, "REAL_GUARDS", False):
        yield
    else:
        with (
            patch.object(
                AuthService,
                "get_identity",
                return_value=Identity(
                    UUID(int=1), "test-user", datetime.now(UTC), SecretStr("test-token")
                ),
            ),
            patch("app.routes.router.require_browser_origin", allow_any_origin),
        ):
            yield


@pytest.fixture(scope="module")
def postgres():
    admin_url = os.environ.get("TEST_DATABASE_URL")
    if not admin_url:
        pytest.skip("Set TEST_DATABASE_URL to run isolated PostgreSQL tests")
    name = "codertr_test_" + uuid4().hex
    with psycopg.connect(admin_url, autocommit=True) as connection:
        connection.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
    url = make_url(admin_url).set(database=name).render_as_string(hide_password=False)
    environment = os.environ | {"DATABASE_URL": url, "ENVIRONMENT": "test"}
    directory = Path(__file__).resolve().parents[1]
    try:
        # A table the API does not own, which migrations must leave alone.
        with psycopg.connect(url) as connection:
            connection.execute("CREATE TABLE public.unmanaged_sentinel (id integer PRIMARY KEY)")
            connection.execute("INSERT INTO public.unmanaged_sentinel VALUES (1)")
        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=directory,
            env=environment,
            check=True,
            capture_output=True,
        )
        subprocess.run(
            [sys.executable, "-m", "alembic", "check"],
            cwd=directory,
            env=environment,
            check=True,
            capture_output=True,
        )
        yield url
        subprocess.run(
            [sys.executable, "-m", "alembic", "downgrade", "base"],
            cwd=directory,
            env=environment,
            check=True,
            capture_output=True,
        )
        with psycopg.connect(url) as connection:
            assert connection.execute("SELECT id FROM public.unmanaged_sentinel").fetchone() == (1,)
            schemas = connection.execute(
                "SELECT schema_name FROM information_schema.schemata "
                "WHERE schema_name IN ('auth', 'reviews', 'voice', 'config', 'migrations')"
            ).fetchall()
            # Downgrading removes every app schema; only Alembic's version table remains.
            assert schemas == [("migrations",)]
    finally:
        # The name is generated here, never derived from a production configuration value.
        assert name.startswith("codertr_test_")
        with psycopg.connect(admin_url, autocommit=True) as connection:
            connection.execute(
                sql.SQL("DROP DATABASE {} WITH (FORCE)").format(sql.Identifier(name))
            )


@pytest.fixture
def review_database(postgres):
    with psycopg.connect(postgres) as connection:
        connection.execute("DELETE FROM auth.users")
        # Usage outlives users and reviews by design, so clear it separately.
        connection.execute("DELETE FROM voice.usage")
        for user_id in (UUID(int=1), UUID(int=2)):
            connection.execute(
                "INSERT INTO auth.users (id, github_user_id, github_login, created_at) "
                "VALUES (%s, %s, %s, now())",
                (user_id, user_id.int, f"test-user-{user_id.int}"),
            )
    return postgres
