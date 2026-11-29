from collections.abc import AsyncGenerator, Callable
from contextlib import AbstractAsyncContextManager, asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession

from app.database import Database
from app.repositories.auth.auth_repository import AuthRepository
from app.repositories.reviews.reviews_repository import ReviewRepository


class UnitOfWork:
    """Every repository, bound to one transaction."""

    def __init__(self, session: AsyncSession) -> None:
        self.auth = AuthRepository(session)
        self.reviews = ReviewRepository(session)


UnitOfWorkFactory = Callable[[], AbstractAsyncContextManager[UnitOfWork]]


def unit_of_work_factory(database: Database) -> UnitOfWorkFactory:
    """Open a transaction per call. It commits on exit and rolls back if the block raises."""

    @asynccontextmanager
    async def unit_of_work() -> AsyncGenerator[UnitOfWork, None]:
        async with database.transaction() as session:
            yield UnitOfWork(session)

    return unit_of_work
