import hashlib
import secrets
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TypeGuard
from uuid import UUID

from cryptography.fernet import Fernet, InvalidToken
from pydantic import SecretStr

from app.config import Settings
from app.integrations.github.github_oauth import GitHubOAuth
from app.repositories.auth.auth_map import GitHubOAuthAttempt, Session
from app.services.auth.auth_errors import AuthError
from app.utils.transaction import TransactionFactory

OAUTH_ATTEMPT_SECONDS = 300
SIGN_IN_WINDOW_SECONDS = 60
SIGN_IN_START_LIMIT = 60
TOKEN_LENGTH = 43  # secrets.token_urlsafe(32)


@dataclass(frozen=True)
class Identity:
    user_id: UUID
    github_login: str
    expires_at: datetime
    github_token: SecretStr = field(repr=False)


def token_hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def invalid_attempt() -> AuthError:
    return AuthError("invalid_oauth_attempt", "GitHub sign-in is invalid or expired", 400)


def unauthenticated() -> AuthError:
    return AuthError("unauthenticated", "Authentication is required")


def is_well_formed_token(value: str | None) -> TypeGuard[str]:
    return (
        value is not None
        and len(value) == TOKEN_LENGTH
        and all(c.isascii() and (c.isalnum() or c in "-_") for c in value)
    )


class AuthService:
    def __init__(
        self, *, transaction: TransactionFactory, settings: Settings, oauth: GitHubOAuth
    ) -> None:
        self._transaction = transaction
        self.settings = settings
        self._oauth = oauth
        key = settings.github_token_encryption_key
        self._cipher = Fernet(key.get_secret_value()) if key else None

    async def start(self, ip: str, previous_token: str | None) -> tuple[str, str]:
        """Begin GitHub sign-in. Returns the GitHub URL and the nonce for the browser cookie."""
        cipher = self._require_cipher()
        state, verifier, nonce = (secrets.token_urlsafe(32) for _ in range(3))
        authorization_url = self._oauth.authorization_url(state, verifier)
        if not await self._allow_start(ip):
            raise AuthError("rate_limited", "Too many sign-in requests; try again later", 429)
        attempt = GitHubOAuthAttempt(
            state_hash=token_hash(state),
            nonce_hash=token_hash(nonce),
            pkce_verifier=cipher.encrypt(verifier.encode()),
            # The Strict session cookie can be absent on the GitHub callback.
            previous_session_hash=token_hash(previous_token) if previous_token else None,
            expires_at=datetime.now(UTC) + timedelta(seconds=OAUTH_ATTEMPT_SECONDS),
        )
        async with self._transaction() as tx:
            tx.auth.add_oauth_attempt(attempt)
        return authorization_url, nonce

    async def complete(
        self, code: str | None, state: str, nonce: str | None
    ) -> tuple[str, Identity]:
        """Finish GitHub sign-in. Returns the new session token and its identity."""
        attempt = await self._claim_attempt(state, nonce)
        if code is None:
            raise AuthError("github_oauth_denied", "GitHub sign-in was cancelled", 400)
        verifier = self._decrypt(attempt.pkce_verifier, invalid_attempt)
        requested_at = datetime.now(UTC)
        github_token = await self._oauth.exchange(code, verifier)
        profile = await self._oauth.user(github_token.access_token)
        now = datetime.now(UTC)
        expires_at = min(
            now + timedelta(seconds=self.settings.auth_session_seconds),
            requested_at + timedelta(seconds=github_token.expires_in),
        )
        if expires_at <= now:
            raise AuthError("github_oauth_failed", "GitHub returned an expired credential", 502)
        raw_token = secrets.token_urlsafe(32)
        async with self._transaction() as tx:
            user = await tx.auth.upsert_github_user(profile.id, profile.login)
            if user.disabled_at is not None:
                raise unauthenticated()
            if attempt.previous_session_hash:
                await tx.auth.delete_session(attempt.previous_session_hash)
            tx.auth.add_session(
                Session(
                    token_hash=token_hash(raw_token),
                    user_id=user.id,
                    github_token_ciphertext=self._require_cipher().encrypt(
                        github_token.access_token.get_secret_value().encode()
                    ),
                    created_at=now,
                    expires_at=expires_at,
                )
            )
        return raw_token, Identity(user.id, profile.login, expires_at, github_token.access_token)

    async def authenticate(self, raw_token: str | None) -> Identity:
        if not is_well_formed_token(raw_token):
            raise unauthenticated()
        async with self._transaction() as tx:
            found = await tx.auth.find_active_session(token_hash(raw_token))
        if found is None:
            raise unauthenticated()
        session, user = found
        github_token = self._decrypt(session.github_token_ciphertext, unauthenticated)
        return Identity(user.id, user.github_login, session.expires_at, SecretStr(github_token))

    async def logout(self, raw_token: str | None) -> None:
        if raw_token:
            async with self._transaction() as tx:
                await tx.auth.delete_session(token_hash(raw_token))

    async def logout_all(self, user_id: UUID) -> None:
        async with self._transaction() as tx:
            await tx.auth.delete_user_sessions(user_id)

    async def cleanup(self) -> None:
        async with self._transaction() as tx:
            await tx.auth.delete_expired()

    async def _allow_start(self, ip: str) -> bool:
        """Count this start in the caller's per-minute window. Committed even when refused."""
        window = int(datetime.now(UTC).timestamp()) // SIGN_IN_WINDOW_SECONDS
        window_ends = datetime.fromtimestamp((window + 1) * SIGN_IN_WINDOW_SECONDS, UTC)
        async with self._transaction() as tx:
            count = await tx.auth.increment_rate_limit(
                f"github-start:{token_hash(ip)}:{window}", window_ends
            )
        return count <= SIGN_IN_START_LIMIT

    async def _claim_attempt(self, state: str, nonce: str | None) -> GitHubOAuthAttempt:
        """Use up the sign-in attempt matching the callback's state and the browser's nonce."""
        self._require_cipher()
        if not is_well_formed_token(nonce):
            raise invalid_attempt()
        async with self._transaction() as tx:
            attempt = await tx.auth.claim_oauth_attempt(token_hash(state), token_hash(nonce))
        if attempt is None:
            raise invalid_attempt()
        return attempt

    def _decrypt(self, ciphertext: bytes, failure: Callable[[], AuthError]) -> str:
        try:
            return self._require_cipher().decrypt(ciphertext).decode()
        except InvalidToken:
            raise failure() from None

    def _require_cipher(self) -> Fernet:
        if self._cipher is None:
            raise AuthError("auth_unavailable", "GitHub sign-in is not configured", 503)
        return self._cipher
