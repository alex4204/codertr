from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from pydantic import SecretStr
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.utils.errors import AppError


class Base(DeclarativeBase):
    pass


class StorageUnavailable(AppError):
    """The database is unconfigured or unreachable."""

    def __init__(self) -> None:
        super().__init__(
            "storage_unavailable",
            "Something went wrong on our side. Please try again in a moment.",
            503,
        )


def _asyncpg_url(database_url: SecretStr | None) -> URL | None:
    """Return DATABASE_URL for the asyncpg driver, or None when it is not set."""
    raw = database_url.get_secret_value() if database_url else ""
    if not raw:
        return None
    url = make_url(raw.replace("postgres://", "postgresql://", 1))
    if url.get_backend_name() != "postgresql":
        raise ValueError("DATABASE_URL must use PostgreSQL")
    return url.set(drivername="postgresql+asyncpg")


class Database:
    def __init__(self, database_url: SecretStr | None) -> None:
        """Without a URL there is no engine, and every transaction raises StorageUnavailable."""
        url = _asyncpg_url(database_url)
        self.engine: AsyncEngine | None = None
        self._sessions: async_sessionmaker[AsyncSession] | None = None
        if url is not None:
            self.engine = create_async_engine(
                url,
                hide_parameters=True,
                pool_pre_ping=True,
                pool_timeout=5,
                connect_args={"timeout": 5, "command_timeout": 10},
            )
            self._sessions = async_sessionmaker(self.engine, expire_on_commit=False)

    @asynccontextmanager
    async def transaction(self) -> AsyncGenerator[AsyncSession, None]:
        if self._sessions is None:
            raise StorageUnavailable()
        try:
            async with self._sessions.begin() as session:
                yield session
        except (SQLAlchemyError, OSError, TimeoutError):
            raise StorageUnavailable() from None

    async def close(self) -> None:
        if self.engine is not None:
            await self.engine.dispose()
