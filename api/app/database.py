from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import Settings

# Services pass this session from a repository transaction back into repository methods.
Transaction = AsyncSession


class Base(DeclarativeBase):
    pass


class StorageUnavailable(Exception):
    """The database is unconfigured or unreachable. Services translate it into their own error."""


class Database:
    def __init__(self, settings: Settings) -> None:
        url = settings.database_url.get_secret_value() if settings.database_url else None
        if url:
            parsed = make_url(url.replace("postgres://", "postgresql://", 1))
            if parsed.get_backend_name() != "postgresql":
                raise ValueError("DATABASE_URL must use PostgreSQL")
            url = parsed.set(drivername="postgresql+asyncpg").render_as_string(hide_password=False)
        self.engine = (
            create_async_engine(
                url,
                hide_parameters=True,
                pool_pre_ping=True,
                pool_timeout=5,
                connect_args={"timeout": 5, "command_timeout": 10},
            )
            if url
            else None
        )
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)

    @asynccontextmanager
    async def transaction(self) -> AsyncGenerator[AsyncSession, None]:
        if self.engine is None:
            raise StorageUnavailable("Database is not configured")
        try:
            async with self.sessions.begin() as session:
                yield session
        except (SQLAlchemyError, OSError, TimeoutError):
            raise StorageUnavailable("Database is temporarily unavailable") from None

    async def close(self) -> None:
        if self.engine is not None:
            await self.engine.dispose()
