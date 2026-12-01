from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import APIKeyCookie
from fastapi.security.base import SecurityBase

from app.dependencies import AuthServiceDependency
from app.services.auth.auth import Identity

AUTH_SECURITY_SCHEME = "Auth"


async def require_identity(request: Request, service: AuthServiceDependency) -> Identity:
    return await service.get_identity(request.cookies.get(service.settings.auth_cookie_name))


CurrentIdentity = Annotated[Identity, Depends(require_identity)]


class RequireSignIn(SecurityBase):
    """Require a signed-in session cookie. OpenAPI shows it as the `Auth` cookie scheme."""

    def __init__(self, *, cookie_name: str) -> None:
        self.scheme_name = AUTH_SECURITY_SCHEME
        self.model = APIKeyCookie(name=cookie_name).model

    async def __call__(self, identity: CurrentIdentity) -> Identity:
        return identity
