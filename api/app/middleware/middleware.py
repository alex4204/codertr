from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.config import Settings
from app.middleware.body_limit import BodyLimit
from app.middleware.no_store import NoStore
from app.middleware.request_log import RequestLog


def register_middleware(app: FastAPI, settings: Settings) -> None:
    """Wrap every request. Starlette runs the last middleware added first, so these are added
    innermost first: a request passes through them from the bottom of this function up."""
    app.add_middleware(BodyLimit)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Requested-With", "Idempotency-Key"],
    )
    app.add_middleware(NoStore)
    app.add_middleware(RequestLog)
    # Outermost, so the sign-in rate limit sees the visitor's IP rather than the proxy's.
    app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=settings.trusted_proxy_ips)
