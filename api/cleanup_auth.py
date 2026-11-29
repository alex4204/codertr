"""Delete expired auth records. Run periodically: uv run python cleanup_auth.py."""

import asyncio

import httpx

from app.config import Settings
from app.database import Database
from app.integrations.github.github_oauth import GitHubOAuth
from app.repositories.unit_of_work import unit_of_work_factory
from app.services.auth.auth import AuthService


async def main() -> None:
    settings = Settings()
    database = Database(settings)
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            oauth = GitHubOAuth(client, settings)
            await AuthService(unit_of_work_factory(database), settings, oauth).cleanup()
    finally:
        await database.close()


if __name__ == "__main__":
    asyncio.run(main())
