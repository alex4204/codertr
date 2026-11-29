import asyncio
import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, suppress

import httpx
from elevenlabs import AsyncElevenLabs
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from app.config import Settings, get_settings
from app.database import Database
from app.dependencies import AppServices
from app.integrations.elevenlabs.elevenlabs_sdk_realtime import ElevenLabsRealtime
from app.integrations.github.github import GitHub
from app.integrations.github.github_oauth import GitHubOAuth
from app.repositories.auth.auth_repository import AuthRepository
from app.repositories.reviews.reviews_repository import ReviewRepository
from app.routes.health.health import router as health_router
from app.routes.router import create_api_router
from app.services.auth.auth import AuthService
from app.services.auth.auth_errors import AuthError
from app.services.reviews.reviews import ReviewService
from app.services.reviews.reviews_models import ReviewError
from app.utils.requests import register_request_logging
from app.utils.responses import register_exception_handlers

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None, *, transport: httpx.AsyncBaseTransport | None = None
) -> FastAPI:
    """Serve an unhealthy fallback if application construction fails."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("app").setLevel(logging.INFO)
    try:
        config = settings if settings is not None else get_settings()
        return create_healthy_app(config, transport=transport)
    except ValidationError as exc:
        # Settings validation can contain raw environment secrets in its input details.
        logger.error(
            "Application configuration invalid fields=%s",
            [error["loc"] for error in exc.errors(include_input=False)],
        )
        return create_unhealthy_app()
    except Exception:
        logger.exception("Application initialisation failed")
        return create_unhealthy_app()


def create_unhealthy_app() -> FastAPI:
    """Expose only health and diagnostics when initialisation fails."""
    app = FastAPI(title="CodeRTR API (unhealthy)", version="0.1.0")
    app.state.healthy = False
    register_exception_handlers(app)
    app.include_router(health_router)
    return app


def create_healthy_app(
    config: Settings, *, transport: httpx.AsyncBaseTransport | None = None
) -> FastAPI:
    """Build the full application after validating required configuration."""
    client = httpx.AsyncClient(timeout=10.0, transport=transport)
    database = Database(config)
    auth = AuthService(AuthRepository(database), config, GitHubOAuth(client, config))
    elevenlabs = AsyncElevenLabs(
        api_key=config.elevenlabs_api_key.get_secret_value() if config.elevenlabs_api_key else None,
        httpx_client=client,
    )
    reviews = ReviewService(
        GitHub(client),
        ElevenLabsRealtime(config, elevenlabs),
        ReviewRepository(database),
        config,
    )

    async def cleanup_sessions() -> None:
        while True:
            await asyncio.sleep(30)
            if database.engine is not None:
                try:
                    await auth.cleanup()
                except AuthError as exc:
                    logger.warning("Auth cleanup unavailable code=%s", exc.code)
                try:
                    await reviews.cleanup()
                except ReviewError as exc:
                    logger.warning("Review cleanup unavailable code=%s", exc.code)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[AppServices, None]:
        async with client:
            cleanup = asyncio.create_task(cleanup_sessions())
            try:
                yield {"auth_service": auth, "review_service": reviews}
            finally:
                cleanup.cancel()
                with suppress(asyncio.CancelledError):
                    await cleanup
                await database.close()

    app = FastAPI(title=config.app_name, version="0.1.0", lifespan=lifespan)
    app.state.healthy = True
    register_exception_handlers(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=[
            "Content-Type",
            "X-Requested-With",
            "Idempotency-Key",
        ],
    )
    register_request_logging(app)
    app.include_router(create_api_router(config))
    return app
