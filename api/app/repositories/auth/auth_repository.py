from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.auth.auth_map import GitHubOAuthAttempt, RateLimit, Session, User


class AuthRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def increment_rate_limit(self, key: str, expires_at: datetime) -> int:
        """Count one more request against `key` and return the new total."""
        count = await self._session.execute(
            insert(RateLimit)
            .values(key=key, count=1, expires_at=expires_at)
            .on_conflict_do_update(
                index_elements=[RateLimit.key], set_={"count": RateLimit.count + 1}
            )
            .returning(RateLimit.count)
        )
        return count.scalar_one()

    def add_oauth_attempt(self, attempt: GitHubOAuthAttempt) -> None:
        self._session.add(attempt)

    async def claim_oauth_attempt(
        self, state_hash: str, nonce_hash: str
    ) -> GitHubOAuthAttempt | None:
        """Delete and return an unexpired attempt, so it can be claimed once across workers."""
        return await self._session.scalar(
            delete(GitHubOAuthAttempt)
            .where(
                GitHubOAuthAttempt.state_hash == state_hash,
                GitHubOAuthAttempt.nonce_hash == nonce_hash,
                GitHubOAuthAttempt.expires_at > datetime.now(UTC),
            )
            .returning(GitHubOAuthAttempt)
        )

    async def upsert_github_user(self, github_user_id: int, github_login: str) -> User:
        """Create the user on first sign-in, or refresh their GitHub login."""
        users = await self._session.scalars(
            insert(User)
            .values(
                id=uuid4(),
                github_user_id=github_user_id,
                github_login=github_login,
                created_at=datetime.now(UTC),
            )
            .on_conflict_do_update(
                index_elements=[User.github_user_id], set_={"github_login": github_login}
            )
            .returning(User),
            execution_options={"populate_existing": True},
        )
        return users.one()

    def add_session(self, session: Session) -> None:
        self._session.add(session)

    async def find_active_session(self, token_hash: str) -> tuple[Session, User] | None:
        """Return an unexpired session and its user, unless the user is disabled."""
        row = (
            await self._session.execute(
                select(Session, User)
                .join(User)
                .where(
                    Session.token_hash == token_hash,
                    Session.expires_at > datetime.now(UTC),
                    User.disabled_at.is_(None),
                )
            )
        ).first()
        return (row[0], row[1]) if row else None

    async def delete_session(self, token_hash: str) -> None:
        await self._session.execute(delete(Session).where(Session.token_hash == token_hash))

    async def delete_user_sessions(self, user_id: UUID) -> None:
        await self._session.execute(delete(Session).where(Session.user_id == user_id))

    async def delete_expired(self) -> None:
        """Delete expired sessions, sign-in attempts and rate-limit windows."""
        now = datetime.now(UTC)
        for table in (Session, GitHubOAuthAttempt, RateLimit):
            await self._session.execute(delete(table).where(table.expires_at <= now))
