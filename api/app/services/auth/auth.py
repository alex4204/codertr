import hashlib
import secrets
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from uuid import UUID

from cryptography.fernet import Fernet, InvalidToken
from pydantic import SecretStr

from app.config import Settings
from app.database import StorageUnavailable, Transaction
from app.integrations.github.github_oauth import GitHubOAuth
from app.repositories.auth.auth_repository import AuthRepository
from app.services.auth.auth_errors import AuthError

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
    def __init__(self, repository: AuthRepository, settings: Settings, oauth: GitHubOAuth) -> None:
        self._repository, self.settings, self._oauth = repository, settings, oauth
        key = settings.github_token_encryption_key
        self._cipher = Fernet(key.get_secret_value()) if key else None

    @asynccontextmanager
    async def _transaction(self) -> AsyncGenerator[Transaction, None]:
        try:
            async with self._repository.transaction() as db:
                yield db
        except StorageUnavailable:
            raise AuthError(
                "auth_unavailable", "Authentication is temporarily unavailable", 503
            ) from None

    def _require_cipher(self) -> Fernet:
        if self._cipher is None:
            raise AuthError("auth_unavailable", "GitHub sign-in is not configured", 503)
        return self._cipher

    async def _allow_start(self, db: Transaction, ip: str, now: datetime) -> bool:
        window = int(now.timestamp()) // SIGN_IN_WINDOW_SECONDS
        count = await self._repository.increment_rate_limit(
            db,
            f"github-start:{token_hash(ip)}:{window}",
            datetime.fromtimestamp((window + 1) * SIGN_IN_WINDOW_SECONDS, UTC),
        )
        return count <= SIGN_IN_START_LIMIT

    async def start(self, ip: str, previous_token: str | None) -> tuple[str, str]:
        cipher = self._require_cipher()
        state, verifier, nonce = (secrets.token_urlsafe(32) for _ in range(3))
        authorization_url = self._oauth.authorization_url(state, verifier)
        now = datetime.now(UTC)
        async with self._transaction() as db:
            allowed = await self._allow_start(db, ip, now)
            if allowed:
                self._repository.add_oauth_attempt(
                    db,
                    state_hash=token_hash(state),
                    nonce_hash=token_hash(nonce),
                    pkce_verifier=cipher.encrypt(verifier.encode()),
                    # The Strict session cookie can be absent on the GitHub callback.
                    previous_session_hash=token_hash(previous_token) if previous_token else None,
                    expires_at=now + timedelta(seconds=OAUTH_ATTEMPT_SECONDS),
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
        async with self._transaction() as db:
            attempt = await self._repository.claim_oauth_attempt(
                db, token_hash(state), token_hash(nonce), datetime.now(UTC)
            )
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
        async with self._transaction() as db:
            user = await self._repository.upsert_github_user(db, profile.id, profile.login, now)
            if user.disabled_at is not None:
                raise AuthError("unauthenticated", "Authentication is required")
            if attempt.previous_session_hash:
                await self._repository.delete_session(db, attempt.previous_session_hash)
            self._repository.add_session(
                db,
                token_hash=token_hash(raw_token),
                user_id=user.id,
                github_token_ciphertext=cipher.encrypt(
                    token.access_token.get_secret_value().encode()
                ),
                created_at=now,
                expires_at=expiry,
            )
        return raw_token, Identity(user.id, profile.login, expiry, token.access_token)

    async def authenticate(self, raw_token: str | None) -> Identity:
        if (
            not raw_token
            or len(raw_token) != 43
            or not all(c.isascii() and (c.isalnum() or c in "-_") for c in raw_token)
        ):
            raise AuthError("unauthenticated", "Authentication is required")
        async with self._transaction() as db:
            found = await self._repository.find_active_session(
                db, token_hash(raw_token), datetime.now(UTC)
            )
        if found is None:
            raise AuthError("unauthenticated", "Authentication is required")
        session, user = found
        try:
            token = SecretStr(
                self._require_cipher().decrypt(session.github_token_ciphertext).decode()
            )
        except InvalidToken:
            raise AuthError("unauthenticated", "Authentication is required") from None
        return Identity(user.id, user.github_login, session.expires_at, token)

    async def logout(self, raw_token: str | None) -> None:
        if raw_token:
            async with self._transaction() as db:
                await self._repository.delete_session(db, token_hash(raw_token))

    async def logout_all(self, user_id: UUID) -> None:
        async with self._transaction() as db:
            await self._repository.delete_user_sessions(db, user_id)

    async def cleanup(self) -> None:
        async with self._transaction() as db:
            await self._repository.delete_expired(db, datetime.now(UTC))
