import asyncio
import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, suppress

import httpx
from elevenlabs import AsyncElevenLabs
from fastapi import FastAPI
from pydantic import ValidationError
from pydantic_ai.models import Model

from app.config import Settings, get_settings
from app.database import Database, StorageUnavailable
from app.dependencies import AppServices
from app.integrations.elevenlabs.elevenlabs import ElevenLabs
from app.integrations.github.github import GitHub
from app.integrations.github.github_oauth import GitHubOAuth
from app.integrations.text_model.text_model import TextModel
from app.middleware.middleware import register_middleware
from app.routes.health.health import router as health_router
from app.routes.router import create_api_router
from app.services.auth.auth import AuthService
from app.services.code.code import CodeService
from app.services.repositories.repositories import RepositoryService
from app.services.reviews.reviews import ReviewService
from app.services.summaries.summaries import SummaryService
from app.services.user_settings.user_settings import UserSettingsService
from app.services.voice.voice import VoiceService
from app.utils.responses import register_exception_handlers
from app.utils.transaction import transaction_factory

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
    summary_model: Model | None = None,
) -> FastAPI:
    """Serve an unhealthy fallback if application construction fails.

    Tests pass `transport` and `summary_model` in place of the real providers."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    logging.getLogger("app").setLevel(logging.INFO)
    try:
        return _create_healthy_app(
            settings or get_settings(), transport=transport, summary_model=summary_model
        )
    except ValidationError as exc:
        # Settings validation can contain raw environment secrets in its input details.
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


async def _clean_up_periodically(services: AppServices, database: Database) -> None:
    """Delete expired sign-in data every 30 seconds."""
    while database.engine is not None:
        await asyncio.sleep(30)
        try:
            await services["auth_service"].clean_up_expired()
        except StorageUnavailable:
            logger.warning("Cleanup skipped: storage unavailable")


async def _resume_summaries(services: AppServices) -> None:
    """Write the summaries a previous run left pending."""
    try:
        await services["summary_service"].resume_pending()
    except StorageUnavailable:
        logger.warning("Summary resume skipped: storage unavailable")


def _create_healthy_app(
    config: Settings,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
    summary_model: Model | None = None,
) -> FastAPI:
    """Build the full application after validating required configuration."""
    client = httpx.AsyncClient(timeout=10.0, transport=transport)
    database = Database(config)
    transaction = transaction_factory(database)
    github = GitHub(client)
    elevenlabs = AsyncElevenLabs(
        api_key=config.elevenlabs_api_key.get_secret_value() if config.elevenlabs_api_key else None,
        httpx_client=client,
    )
    review_service = ReviewService(transaction=transaction, github=github)
    code_service = CodeService(review_service=review_service, github=github)
    user_settings_service = UserSettingsService(transaction=transaction, settings=config)
    text_model = TextModel(settings=config, model=summary_model)
    services: AppServices = {
        "auth_service": AuthService(
            transaction=transaction,
            settings=config,
            oauth=GitHubOAuth(client=client, settings=config),
        ),
        "review_service": review_service,
        "voice_service": VoiceService(
            transaction=transaction,
            review_service=review_service,
            code_service=code_service,
            user_settings=user_settings_service,
            elevenlabs=ElevenLabs(settings=config, client=elevenlabs),
            text_model=text_model,
            settings=config,
        ),
        "code_service": code_service,
        "repository_service": RepositoryService(github=github, settings=config),
        "user_settings_service": user_settings_service,
        "summary_service": SummaryService(
            transaction=transaction, review_service=review_service, text_model=text_model
        ),
    }

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[AppServices, None]:
        async with client:
            tasks = [
                asyncio.create_task(_clean_up_periodically(services, database)),
                asyncio.create_task(_resume_summaries(services)),
            ]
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
    app.state.settings = config
    register_exception_handlers(app)
    register_middleware(app, config)
    app.include_router(create_api_router())
    return app
