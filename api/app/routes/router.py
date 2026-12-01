from fastapi import APIRouter, Depends

from app.middleware.guards.auth import require_auth
from app.middleware.guards.browser_origin import require_browser_origin
from app.routes.auth.auth import router as auth_router
from app.routes.github.github import router as github_router
from app.routes.health.health import router as health_router
from app.routes.reviews.reviews import router as review_router
from app.routes.user_settings.user_settings import router as user_settings_router
from app.utils.responses import ErrorResponse


def create_api_router() -> APIRouter:
    router = APIRouter(
        responses={422: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    )
    router.include_router(health_router)
    router.include_router(
        auth_router,
        dependencies=[Depends(require_browser_origin)],
    )
    for protected in (github_router, review_router, user_settings_router):
        router.include_router(
            protected,
            dependencies=[Depends(require_browser_origin), Depends(require_auth)],
            responses={401: {"model": ErrorResponse}},
        )
    return router
