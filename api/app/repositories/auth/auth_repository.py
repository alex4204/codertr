from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from app.database import Database, Transaction
from app.repositories.auth.auth_map import GitHubOAuthAttempt, RateLimit, Session, User


class AuthRepository:
    def __init__(self, database: Database) -> None:
        self._database = database

    @asynccontextmanager
    async def transaction(self) -> AsyncGenerator[Transaction, None]:
        async with self._database.transaction() as db:
            yield db

    async def increment_rate_limit(self, db: Transaction, key: str, expires_at: datetime) -> int:
        """Count one more request against `key` and return the new total."""
        statement = (
            insert(RateLimit)
            .values(key=key, count=1, expires_at=expires_at)
            .on_conflict_do_update(
                index_elements=[RateLimit.key], set_={"count": RateLimit.count + 1}
            )
            .returning(RateLimit.count)
        )
        return (await db.execute(statement)).scalar_one()

    def add_oauth_attempt(
        self,
        db: Transaction,
        *,
        state_hash: str,
        nonce_hash: str,
        pkce_verifier: bytes,
        previous_session_hash: str | None,
        expires_at: datetime,
    ) -> None:
        db.add(
            GitHubOAuthAttempt(
                state_hash=state_hash,
                nonce_hash=nonce_hash,
                pkce_verifier=pkce_verifier,
                previous_session_hash=previous_session_hash,
                expires_at=expires_at,
            )
        )

    async def claim_oauth_attempt(
        self, db: Transaction, state_hash: str, nonce_hash: str, now: datetime
    ) -> GitHubOAuthAttempt | None:
        """Delete and return an unexpired attempt, so it can be claimed once across workers."""
        return await db.scalar(
            delete(GitHubOAuthAttempt)
            .where(
                GitHubOAuthAttempt.state_hash == state_hash,
                GitHubOAuthAttempt.nonce_hash == nonce_hash,
                GitHubOAuthAttempt.expires_at > now,
            )
            .returning(GitHubOAuthAttempt)
        )

    async def upsert_github_user(
        self, db: Transaction, github_user_id: int, github_login: str, now: datetime
    ) -> User:
        """Create the user on first sign-in, or refresh their GitHub login."""
        users = await db.scalars(
            insert(User)
            .values(
                id=uuid4(), github_user_id=github_user_id, github_login=github_login, created_at=now
            )
            .on_conflict_do_update(
                index_elements=[User.github_user_id], set_={"github_login": github_login}
            )
            .returning(User),
            execution_options={"populate_existing": True},
        )
        return users.one()

    def add_session(
        self,
        db: Transaction,
        *,
        token_hash: str,
        user_id: UUID,
        github_token_ciphertext: bytes,
        created_at: datetime,
        expires_at: datetime,
    ) -> None:
        db.add(
            Session(
                token_hash=token_hash,
                user_id=user_id,
                github_token_ciphertext=github_token_ciphertext,
                created_at=created_at,
                expires_at=expires_at,
            )
        )

    async def find_active_session(
        self, db: Transaction, token_hash: str, now: datetime
    ) -> tuple[Session, User] | None:
        """Return an unexpired session and its user, unless the user is disabled."""
        row = (
            await db.execute(
                select(Session, User)
                .join(User)
                .where(
                    Session.token_hash == token_hash,
                    Session.expires_at > now,
                    User.disabled_at.is_(None),
                )
            )
        ).first()
        return (row[0], row[1]) if row else None

    async def delete_session(self, db: Transaction, token_hash: str) -> None:
        await db.execute(delete(Session).where(Session.token_hash == token_hash))

    async def delete_user_sessions(self, db: Transaction, user_id: UUID) -> None:
        await db.execute(delete(Session).where(Session.user_id == user_id))

    async def delete_expired(self, db: Transaction, now: datetime) -> None:
        """Delete expired sessions, sign-in attempts and rate-limit windows."""
        for table in (Session, GitHubOAuthAttempt, RateLimit):
            await db.execute(delete(table).where(table.expires_at <= now))
