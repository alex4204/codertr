from fastapi import Request

from app.dependencies import ConfigDependency
from app.utils.errors import AppError


async def require_browser_origin(request: Request, config: ConfigDependency) -> None:
    """Require a mutation to come from the web app's origin with its JSON request headers."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    if (
        request.headers.get("origin") not in config.cors_origins
        or request.headers.get("sec-fetch-site") == "cross-site"
        # A custom header requires CORS preflight for browser cross-origin requests.
        or request.headers.get("x-requested-with") != "codertr-web"
    ):
        raise AppError(
            "untrusted_request",
            "This request was blocked because it didn't come from the app.",
            403,
        )
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type and content_type != "application/json":
        raise AppError(
            "unsupported_content_type",
            "This request was sent in a format the app doesn't accept.",
            415,
        )
    if not content_type and await request.body():
        raise AppError(
            "unsupported_content_type",
            "This request was sent in a format the app doesn't accept.",
            415,
        )
