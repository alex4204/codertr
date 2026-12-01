import asyncio

from alembic import context
from sqlalchemy import text

from app.config import Settings
from app.database import Base, Database
from app.repositories.auth import auth_map  # noqa: F401
from app.repositories.reviews import reviews_map  # noqa: F401
from app.repositories.user_settings import user_settings_map  # noqa: F401
from app.repositories.voice import voice_map  # noqa: F401

# Alembic records the applied revision in its own schema, apart from the app's tables.
VERSION_SCHEMA = "migrations"


def include_name(name: str | None, type_: str, parent_names: dict[str, str | None]) -> bool:
    # Compare only the API's own schemas, never tables anything else keeps elsewhere.
    if type_ == "schema":
        return name in {"auth", "reviews", "voice", "settings"}
    return True


def configure(connection: object = None) -> None:
    context.configure(
        connection=connection,
        url="postgresql+asyncpg://" if connection is None else None,
        target_metadata=Base.metadata,
        include_schemas=True,
        include_name=include_name,
        version_table_schema=VERSION_SCHEMA,
        literal_binds=connection is None,
    )
    with context.begin_transaction():
        if connection is None:
            context.execute(f"CREATE SCHEMA IF NOT EXISTS {VERSION_SCHEMA}")
        context.run_migrations()


async def online() -> None:
    database = Database(Settings())
    if database.engine is None:
        raise RuntimeError("Set DATABASE_URL before running migrations")
    try:
        async with database.engine.connect() as connection:
            await connection.execute(text(f"CREATE SCHEMA IF NOT EXISTS {VERSION_SCHEMA}"))
            await connection.commit()
            await connection.run_sync(configure)
    finally:
        await database.close()


if context.is_offline_mode():
    configure()
else:
    asyncio.run(online())
