from fastapi import Request

from app.config import Settings
from app.services.auth.auth_errors import AuthError


class RequireBrowserOrigin:
    """Tokenless protection for browser mutations; attach only to browser API routers."""

    def __init__(self, settings: Settings) -> None:
        self._origins = frozenset(settings.cors_origins)

    async def __call__(self, request: Request) -> None:
        if request.method in {"GET", "HEAD", "OPTIONS"}:
            return
        if (
            request.headers.get("origin") not in self._origins
            or request.headers.get("sec-fetch-site") == "cross-site"
            # A custom header requires CORS preflight for browser cross-origin requests.
            or request.headers.get("x-requested-with") != "codertr-web"
        ):
            raise AuthError("untrusted_request", "Request origin is not allowed", 403)
        content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
        if content_type and content_type != "application/json":
            raise AuthError("unsupported_content_type", "Use an application/json request", 415)
        if not content_type and await request.body():
            raise AuthError("unsupported_content_type", "Use an application/json request", 415)
