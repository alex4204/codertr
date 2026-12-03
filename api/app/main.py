import asyncio
import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, suppress

import httpx
from elevenlabs import AsyncElevenLabs
from fastapi import FastAPI
from pydantic import ValidationError

from app.config import Config, get_config
from app.database import Database, StorageUnavailable
from app.dependencies import AppServices
from app.integrations.elevenlabs.elevenlabs import ElevenLabs
from app.integrations.github.github import GitHub
from app.integrations.github.github_oauth import GitHubOAuth
from app.integrations.llm.llm import LLM
from app.middleware.middleware import register_middleware
from app.routes.health.health import router as health_router
from app.routes.router import create_api_router
from app.services.auth.auth import AuthService
from app.services.code.code import CodeService
from app.services.reviews.reviews import ReviewService
from app.services.summaries.summaries import SummaryService
from app.services.user.user import UserService
from app.services.voice.voice import VoiceService
from app.utils.responses import register_exception_handlers
from app.utils.transaction import transaction_factory

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    """Build the app from the environment's config, or an unhealthy fallback if that fails."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("app").setLevel(logging.INFO)
    try:
        return _create_healthy_app(get_config())
    except ValidationError as exc:
        # Config validation can contain raw environment secrets in its input details.
        logger.error(
            "Application configuration invalid fields=%s",
            [error["loc"] for error in exc.errors(include_input=False)],
        )
        return _create_unhealthy_app()
    except Exception:
        logger.exception("Application initialisation failed")
        return _create_unhealthy_app()


def _create_unhealthy_app() -> FastAPI:
    """Expose only health and diagnostics when initialisation fails."""
    app = FastAPI(title="CodeRTR API (unhealthy)", version="0.1.0")
    app.state.healthy = False
    register_exception_handlers(app)
    app.include_router(health_router)
    return app


async def _clean_up_periodically(auth_service: AuthService) -> None:
    """Delete expired sign-in data every 30 seconds."""
    while True:
        await asyncio.sleep(30)
        try:
            await auth_service.clean_up_expired()
        except StorageUnavailable:
            logger.warning("Cleanup skipped: storage unavailable")


async def _resume_summaries(summary_service: SummaryService) -> None:
    """Write the summaries a previous run left pending."""
    try:
        await summary_service.resume_pending()
    except StorageUnavailable:
        logger.warning("Summary resume skipped: storage unavailable")


def _create_healthy_app(config: Config) -> FastAPI:
    """Build the full application after validating required configuration."""
    client = httpx.AsyncClient(timeout=10.0)
    database = Database(config.database_url)
    transaction = transaction_factory(database)
    github = GitHub(client)
    elevenlabs = AsyncElevenLabs(
        api_key=key.get_secret_value() if (key := config.elevenlabs.api_key) else None,
        httpx_client=client,
    )
    review_service = ReviewService(
        transaction=transaction, github=github, github_app_slug=config.github.app_slug
    )
    code_service = CodeService(review_service=review_service, github=github)
    user_service = UserService(
        transaction=transaction, default_voice=config.elevenlabs.realtime_voice
    )
    llm = LLM(model=config.llm.model, api_key=config.llm_api_key)
    auth_service = AuthService(
        transaction=transaction,
        config=config.auth,
        token_encryption_key=config.github.token_encryption_key,
        oauth=GitHubOAuth(client=client, config=config.github),
    )
    summary_service = SummaryService(
        transaction=transaction, review_service=review_service, llm=llm
    )
    services: AppServices = {
        "auth_service": auth_service,
        "review_service": review_service,
        "voice_service": VoiceService(
            transaction=transaction,
            review_service=review_service,
            code_service=code_service,
            user_service=user_service,
            elevenlabs=ElevenLabs(
                config=config.elevenlabs,
                max_duration_seconds=config.review.max_duration_seconds,
                client=elevenlabs,
            ),
            llm=llm,
            config=config.review,
        ),
        "code_service": code_service,
        "user_service": user_service,
        "summary_service": summary_service,
    }

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[AppServices, None]:
        async with client:
            # Both tasks only touch the database, so without one there is nothing to run.
            tasks = (
                [
                    asyncio.create_task(_clean_up_periodically(auth_service)),
                    asyncio.create_task(_resume_summaries(summary_service)),
                ]
                if database.engine is not None
                else []
            )
            try:
                yield services
            finally:
                for task in tasks:
                    task.cancel()
                    with suppress(asyncio.CancelledError):
                        await task
                await database.close()

    app = FastAPI(title=config.app_name, version="0.1.0", lifespan=lifespan)
    app.state.healthy = True
    app.state.config = config
    register_exception_handlers(app)
    register_middleware(app, config)
    app.include_router(create_api_router())
    return app
