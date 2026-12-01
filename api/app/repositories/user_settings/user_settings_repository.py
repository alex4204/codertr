from datetime import datetime
from uuid import UUID

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.user_settings.user_settings_map import UserSettingsRecord


class UserSettingsRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find(self, owner: UUID) -> UserSettingsRecord | None:
        return await self._session.get(UserSettingsRecord, owner)

    async def save_voice(self, owner: UUID, voice: str, now: datetime) -> None:
        """Insert or update the owner's voice in one statement, so overlapping saves never
        collide on the primary key."""
        statement = insert(UserSettingsRecord).values(user_id=owner, voice=voice, updated_at=now)
        await self._session.execute(
            statement.on_conflict_do_update(
                index_elements=[UserSettingsRecord.user_id],
                set_={"voice": voice, "updated_at": now},
            )
        )
