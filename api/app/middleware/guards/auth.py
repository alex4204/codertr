from typing import Annotated

from fastapi import Depends, Request

from app.dependencies import AuthServiceDependency, ConfigDependency
from app.services.auth.auth import Identity


async def require_auth(
    request: Request, auth: AuthServiceDependency, config: ConfigDependency
) -> Identity:
    """Return the signed-in user for the session cookie, or raise `unauthenticated` (401)."""
    return await auth.get_identity(request.cookies.get(config.auth.session_cookie))


# FastAPI runs a dependency once per request, so a handler taking this reuses the guard's lookup.
CurrentIdentity = Annotated[Identity, Depends(require_auth)]
