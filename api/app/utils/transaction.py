from collections.abc import AsyncGenerator, Callable
from contextlib import AbstractAsyncContextManager, asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession

from app.database import Database
from app.repositories.auth.auth_repository import AuthRepository
from app.repositories.reviews.reviews_repository import ReviewRepository
from app.repositories.user_settings.user_settings_repository import UserSettingsRepository
from app.repositories.voice.voice_repository import VoiceRepository


class Transaction:
    """The repositories, all working inside one database transaction."""

    def __init__(self, session: AsyncSession) -> None:
        self.auth = AuthRepository(session)
        self.reviews = ReviewRepository(session)
        self.voice = VoiceRepository(session)
        self.user_settings = UserSettingsRepository(session)


TransactionFactory = Callable[[], AbstractAsyncContextManager[Transaction]]


def transaction_factory(database: Database) -> TransactionFactory:
    """Open a transaction per call. It commits on exit and rolls back if the block raises."""

    @asynccontextmanager
    async def transaction() -> AsyncGenerator[Transaction, None]:
        async with database.transaction() as session:
            yield Transaction(session)

    return transaction
