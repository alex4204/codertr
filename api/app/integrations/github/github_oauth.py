import base64
import hashlib
from typing import Literal
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel, Field, SecretStr

from app.config import Settings
from app.services.auth.auth_errors import AuthError

AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
TOKEN_URL = "https://github.com/login/oauth/access_token"
USER_URL = "https://api.github.com/user"


class GitHubUserToken(BaseModel):
    access_token: SecretStr = Field(min_length=1)
    expires_in: int = Field(gt=0, le=28800, strict=True)
    token_type: Literal["bearer"]


class GitHubUser(BaseModel):
    id: int = Field(gt=0, le=2**63 - 1, strict=True)
    login: str = Field(min_length=1, max_length=255)


class GitHubOAuth:
    def __init__(self, *, client: httpx.AsyncClient, settings: Settings) -> None:
        self._client = client
        self._settings = settings

    def _configuration(self) -> tuple[str, str, SecretStr]:
        settings = self._settings
        client_id = settings.github_oauth_client_id
        callback = settings.github_oauth_callback_url
        secret = settings.github_oauth_client_secret
        if not client_id or not callback or not secret:
            raise AuthError("auth_unavailable", "GitHub sign-in is not configured", 503)
        return client_id, callback, secret

    def authorization_url(self, state: str, verifier: str) -> str:
        client_id, callback, _ = self._configuration()
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest())
        query = urlencode(
            {
                "client_id": client_id,
                "redirect_uri": callback,
                "state": state,
                "code_challenge": challenge.rstrip(b"=").decode("ascii"),
                "code_challenge_method": "S256",
            }
        )
        return f"{AUTHORIZE_URL}?{query}"

    async def exchange(self, code: str, verifier: str) -> GitHubUserToken:
        client_id, callback, secret = self._configuration()
        try:
            response = await self._client.post(
                TOKEN_URL,
                headers={"Accept": "application/json"},
                data={
                    "client_id": client_id,
                    "client_secret": secret.get_secret_value(),
                    "code": code,
                    "redirect_uri": callback,
                    "code_verifier": verifier,
                },
                follow_redirects=False,
            )
            response.raise_for_status()
            return GitHubUserToken.model_validate_json(response.content)
        except (httpx.HTTPError, ValueError):
            raise AuthError(
                "github_oauth_failed", "GitHub could not complete sign-in", 502
            ) from None

    async def user(self, token: SecretStr) -> GitHubUser:
        try:
            response = await self._client.get(
                USER_URL,
                headers={
                    "Accept": "application/vnd.github+json",
                    "Authorization": f"Bearer {token.get_secret_value()}",
                    "X-GitHub-Api-Version": "2022-11-28",
                },
                follow_redirects=False,
            )
            response.raise_for_status()
            return GitHubUser.model_validate_json(response.content)
        except (httpx.HTTPError, ValueError):
            raise AuthError(
                "github_oauth_failed", "GitHub could not identify the user", 502
            ) from None
