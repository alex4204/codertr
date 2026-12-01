from typing import Annotated

from fastapi import Depends, Request

from app.dependencies import AuthServiceDependency, SettingsDependency
from app.services.auth.auth import Identity


async def require_auth(
    request: Request, auth: AuthServiceDependency, settings: SettingsDependency
) -> Identity:
    """Return the signed-in user for the session cookie, or raise `unauthenticated` (401)."""
    return await auth.get_identity(request.cookies.get(settings.auth_cookie_name))


# FastAPI runs a dependency once per request, so a handler taking this reuses the guard's lookup.
CurrentIdentity = Annotated[Identity, Depends(require_auth)]
