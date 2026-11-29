import hashlib
import secrets
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from cryptography.fernet import Fernet, InvalidToken
from pydantic import SecretStr
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.database import Database
from app.integrations.github.github_oauth import GitHubOAuth
from app.services.auth.auth_errors import AuthError
from app.services.auth.auth_models import GitHubOAuthAttempt, RateLimit, Session, User

OAUTH_ATTEMPT_SECONDS = 300
SIGN_IN_WINDOW_SECONDS = 60
SIGN_IN_START_LIMIT = 60


@dataclass(frozen=True)
class Identity:
    user_id: UUID
    github_login: str
    expires_at: datetime
    github_token: SecretStr = field(repr=False)


def token_hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


class AuthService:
    def __init__(self, database: Database, settings: Settings, oauth: GitHubOAuth) -> None:
        self.database, self.settings, self._oauth = database, settings, oauth
        key = settings.github_token_encryption_key
        self._cipher = Fernet(key.get_secret_value()) if key else None

    def _require_cipher(self) -> Fernet:
        if self._cipher is None:
            raise AuthError("auth_unavailable", "GitHub sign-in is not configured", 503)
        return self._cipher

    async def _allow_start(self, db: AsyncSession, ip: str, now: datetime) -> bool:
        window = int(now.timestamp()) // SIGN_IN_WINDOW_SECONDS
        statement = (
            insert(RateLimit)
            .values(
                key=f"github-start:{token_hash(ip)}:{window}",
                count=1,
                expires_at=datetime.fromtimestamp((window + 1) * SIGN_IN_WINDOW_SECONDS, UTC),
            )
            .on_conflict_do_update(
                index_elements=[RateLimit.key], set_={"count": RateLimit.count + 1}
            )
            .returning(RateLimit.count)
        )
        return (await db.execute(statement)).scalar_one() <= SIGN_IN_START_LIMIT

    async def start(self, ip: str, previous_token: str | None) -> tuple[str, str]:
        cipher = self._require_cipher()
        state, verifier, nonce = (secrets.token_urlsafe(32) for _ in range(3))
        authorization_url = self._oauth.authorization_url(state, verifier)
        now = datetime.now(UTC)
        async with self.database.transaction() as db:
            allowed = await self._allow_start(db, ip, now)
            if allowed:
                db.add(
                    GitHubOAuthAttempt(
                        state_hash=token_hash(state),
                        nonce_hash=token_hash(nonce),
                        pkce_verifier=cipher.encrypt(verifier.encode()),
                        # The Strict session cookie can be absent on the GitHub callback.
                        previous_session_hash=token_hash(previous_token)
                        if previous_token
                        else None,
                        expires_at=now + timedelta(seconds=OAUTH_ATTEMPT_SECONDS),
                    )
                )
        if not allowed:
            raise AuthError("rate_limited", "Too many sign-in requests; try again later", 429)
        return authorization_url, nonce

    async def complete(
        self, code: str | None, state: str, nonce: str | None
    ) -> tuple[str, Identity]:
        cipher = self._require_cipher()
        if not nonce or len(nonce) != 43:
            raise AuthError("invalid_oauth_attempt", "GitHub sign-in is invalid or expired", 400)
        async with self.database.transaction() as db:
            # The matched attempt can be claimed once, including across API workers.
            attempt = (
                await db.execute(
                    delete(GitHubOAuthAttempt)
                    .where(
                        GitHubOAuthAttempt.state_hash == token_hash(state),
                        GitHubOAuthAttempt.nonce_hash == token_hash(nonce),
                        GitHubOAuthAttempt.expires_at > datetime.now(UTC),
                    )
                    .returning(
                        GitHubOAuthAttempt.pkce_verifier, GitHubOAuthAttempt.previous_session_hash
                    )
                )
            ).first()
        if attempt is None:
            raise AuthError("invalid_oauth_attempt", "GitHub sign-in is invalid or expired", 400)
        if code is None:
            raise AuthError("github_oauth_denied", "GitHub sign-in was cancelled", 400)
        try:
            verifier = cipher.decrypt(attempt.pkce_verifier).decode()
        except InvalidToken:
            raise AuthError(
                "invalid_oauth_attempt", "GitHub sign-in is invalid or expired", 400
            ) from None
        requested_at = datetime.now(UTC)
        token = await self._oauth.exchange(code, verifier)
        profile = await self._oauth.user(token.access_token)
        now = datetime.now(UTC)
        expiry = min(
            now + timedelta(seconds=self.settings.auth_session_seconds),
            requested_at + timedelta(seconds=token.expires_in),
        )
        if expiry <= now:
            raise AuthError("github_oauth_failed", "GitHub returned an expired credential", 502)
        raw_token = secrets.token_urlsafe(32)
        async with self.database.transaction() as db:
            user_id, disabled_at = (
                await db.execute(
                    insert(User)
                    .values(
                        id=uuid4(),
                        github_user_id=profile.id,
                        github_login=profile.login,
                        created_at=now,
                    )
                    .on_conflict_do_update(
                        index_elements=[User.github_user_id],
                        set_={"github_login": profile.login},
                    )
                    .returning(User.id, User.disabled_at)
                )
            ).one()
            if disabled_at is not None:
                raise AuthError("unauthenticated", "Authentication is required")
            if attempt.previous_session_hash:
                await db.execute(
                    delete(Session).where(Session.token_hash == attempt.previous_session_hash)
                )
            db.add(
                Session(
                    token_hash=token_hash(raw_token),
                    user_id=user_id,
                    github_token_ciphertext=cipher.encrypt(
                        token.access_token.get_secret_value().encode()
                    ),
                    created_at=now,
                    expires_at=expiry,
                )
            )
        return raw_token, Identity(user_id, profile.login, expiry, token.access_token)

    async def authenticate(self, raw_token: str | None) -> Identity:
        if (
            not raw_token
            or len(raw_token) != 43
            or not all(c.isascii() and (c.isalnum() or c in "-_") for c in raw_token)
        ):
            raise AuthError("unauthenticated", "Authentication is required")
        async with self.database.transaction() as db:
            row = (
                await db.execute(
                    select(Session, User)
                    .join(User)
                    .where(
                        Session.token_hash == token_hash(raw_token),
                        Session.expires_at > datetime.now(UTC),
                        User.disabled_at.is_(None),
                    )
                )
            ).first()
        if row is None:
            raise AuthError("unauthenticated", "Authentication is required")
        session, user = row
        try:
            token = SecretStr(
                self._require_cipher().decrypt(session.github_token_ciphertext).decode()
            )
        except InvalidToken:
            raise AuthError("unauthenticated", "Authentication is required") from None
        return Identity(user.id, user.github_login, session.expires_at, token)

    async def logout(self, raw_token: str | None) -> None:
        if raw_token:
            async with self.database.transaction() as db:
                await db.execute(delete(Session).where(Session.token_hash == token_hash(raw_token)))

    async def logout_all(self, user_id: UUID) -> None:
        async with self.database.transaction() as db:
            await db.execute(delete(Session).where(Session.user_id == user_id))

    async def cleanup(self) -> None:
        now = datetime.now(UTC)
        async with self.database.transaction() as db:
            for model in (Session, GitHubOAuthAttempt, RateLimit):
                await db.execute(delete(model).where(model.expires_at <= now))
