import logging
from time import perf_counter
from uuid import uuid4

from fastapi import FastAPI, Request
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import Response

logger = logging.getLogger(__name__)


def register_request_logging(app: FastAPI) -> None:
    @app.middleware("http")
    async def log_request(request: Request, call_next: RequestResponseEndpoint) -> Response:
        request_id = str(uuid4())
        started = perf_counter()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            response.headers["X-Request-ID"] = request_id
            if request.url.path.startswith(("/auth", "/github", "/reviews")):
                response.headers["Cache-Control"] = "no-store"
            return response
        finally:
            # Log route templates only, excluding query strings, input paths, bodies and headers.
            route = request.scope.get("route")
            logger.info(
                "Request finished request_id=%s method=%s route=%s status=%s duration_ms=%.1f",
                request_id,
                request.method,
                getattr(route, "path", "unmatched"),
                status,
                (perf_counter() - started) * 1000,
            )
