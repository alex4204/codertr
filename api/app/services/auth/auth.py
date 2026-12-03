import hashlib
import secrets
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TypeGuard
from uuid import UUID

from cryptography.fernet import Fernet, InvalidToken
from pydantic import SecretStr

from app.config import AuthConfig
from app.integrations.github.github_oauth import GitHubOAuth
from app.repositories.auth.auth_map import GitHubOAuthAttempt, Session
from app.utils.errors import AppError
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


def _invalid_attempt() -> AppError:
    return AppError("invalid_oauth_attempt", "GitHub sign-in is invalid or expired", 400)


def unauthenticated() -> AppError:
    return AppError("unauthenticated", "Authentication is required", 401)


def _decrypt(cipher: Fernet, ciphertext: bytes, error: AppError) -> str:
    try:
        return cipher.decrypt(ciphertext).decode()
    except InvalidToken:
        raise error from None


def _is_well_formed_token(value: str | None) -> TypeGuard[str]:
    return (
        value is not None
        and len(value) == TOKEN_LENGTH
        and all(c.isascii() and (c.isalnum() or c in "-_") for c in value)
    )


class AuthService:
    def __init__(
        self,
        *,
        transaction: TransactionFactory,
        config: AuthConfig,
        token_encryption_key: SecretStr | None,
        oauth: GitHubOAuth,
    ) -> None:
        self._transaction = transaction
        self._config = config
        self._oauth = oauth
        key = token_encryption_key
        self._cipher = Fernet(key.get_secret_value()) if key else None

    async def begin_sign_in(self, ip: str, previous_token: str | None) -> tuple[str, str]:
        """Begin GitHub sign-in. Returns the GitHub URL and the nonce for the browser cookie."""
        cipher = self._require_cipher()
        state, verifier, nonce = (secrets.token_urlsafe(32) for _ in range(3))
        authorization_url = self._oauth.authorization_url(state, verifier)
        await self._check_sign_in_rate_limit(ip)
        async with self._transaction() as tx:
            tx.auth.add_oauth_attempt(
                GitHubOAuthAttempt(
                    state_hash=token_hash(state),
                    nonce_hash=token_hash(nonce),
                    pkce_verifier=cipher.encrypt(verifier.encode()),
                    # The Strict session cookie can be absent on the GitHub callback.
                    previous_session_hash=token_hash(previous_token) if previous_token else None,
                    expires_at=datetime.now(UTC) + timedelta(seconds=OAUTH_ATTEMPT_SECONDS),
                )
            )
        return authorization_url, nonce

    async def finish_sign_in(
        self, code: str | None, state: str, nonce: str | None
    ) -> tuple[str, Identity]:
        """Finish GitHub sign-in. Returns the new session token and its identity."""
        cipher = self._require_cipher()
        if not _is_well_formed_token(nonce):
            raise _invalid_attempt()
        async with self._transaction() as tx:
            attempt = await tx.auth.claim_oauth_attempt(token_hash(state), token_hash(nonce))
        if attempt is None:
            raise _invalid_attempt()
        if code is None:
            raise AppError("github_oauth_denied", "GitHub sign-in was cancelled", 400)
        verifier = _decrypt(cipher, attempt.pkce_verifier, _invalid_attempt())
        requested_at = datetime.now(UTC)
        github_token = await self._oauth.exchange(code, verifier)
        profile = await self._oauth.user(github_token.access_token)
        now = datetime.now(UTC)
        expires_at = min(
            now + timedelta(seconds=self._config.session_seconds),
            requested_at + timedelta(seconds=github_token.expires_in),
        )
        if expires_at <= now:
            raise AppError("github_oauth_failed", "GitHub returned an expired credential", 502)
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
                    github_token_ciphertext=cipher.encrypt(
                        github_token.access_token.get_secret_value().encode()
                    ),
                    created_at=now,
                    expires_at=expires_at,
                )
            )
        return raw_token, Identity(user.id, profile.login, expires_at, github_token.access_token)

    async def get_identity(self, raw_token: str | None) -> Identity:
        if not _is_well_formed_token(raw_token):
            raise unauthenticated()
        async with self._transaction() as tx:
            found = await tx.auth.find_active_session(token_hash(raw_token))
        if found is None:
            raise unauthenticated()
        session, user = found
        github_token = _decrypt(
            self._require_cipher(), session.github_token_ciphertext, unauthenticated()
        )
        return Identity(user.id, user.github_login, session.expires_at, SecretStr(github_token))

    async def sign_out(self, raw_token: str | None) -> None:
        if raw_token:
            async with self._transaction() as tx:
                await tx.auth.delete_session(token_hash(raw_token))

    async def sign_out_everywhere(self, user_id: UUID) -> None:
        async with self._transaction() as tx:
            await tx.auth.delete_user_sessions(user_id)

    async def clean_up_expired(self) -> None:
        """Delete expired sessions, sign-in attempts and rate counts."""
        async with self._transaction() as tx:
            await tx.auth.delete_expired()

    async def _check_sign_in_rate_limit(self, ip: str) -> None:
        """Count this start in the caller's per-minute window, committed even when refused."""
        window = int(datetime.now(UTC).timestamp()) // SIGN_IN_WINDOW_SECONDS
        window_ends = datetime.fromtimestamp((window + 1) * SIGN_IN_WINDOW_SECONDS, UTC)
        async with self._transaction() as tx:
            count = await tx.auth.increment_rate_limit(
                f"github-start:{token_hash(ip)}:{window}", window_ends
            )
        if count > SIGN_IN_START_LIMIT:
            raise AppError(
                "rate_limited", "Too many sign-in requests; try again later", 429, retry_after=60
            )

    def _require_cipher(self) -> Fernet:
        if self._cipher is None:
            raise AppError("auth_unavailable", "GitHub sign-in is not configured", 503)
        return self._cipher
