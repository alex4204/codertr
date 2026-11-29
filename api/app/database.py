from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import Settings
from app.services.auth.auth_errors import AuthError


class Base(DeclarativeBase):
    pass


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
            raise AuthError("auth_unavailable", "Authentication is not configured", 503)
        try:
            async with self.sessions.begin() as session:
                yield session
        except (SQLAlchemyError, OSError, TimeoutError):
            raise AuthError(
                "auth_unavailable", "Authentication is temporarily unavailable", 503
            ) from None

    async def close(self) -> None:
        if self.engine is not None:
            await self.engine.dispose()
