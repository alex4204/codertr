from fastapi import APIRouter, Depends

from app.config import Settings
from app.middleware.browser_origin import RequireBrowserOrigin
from app.middleware.sign_in import RequireSignIn
from app.routes.auth.auth import router as auth_router
from app.routes.github.github import router as github_router
from app.routes.health.health import router as health_router
from app.routes.reviews.reviews import router as review_router
from app.utils.responses import ErrorResponse


def create_api_router(settings: Settings) -> APIRouter:
    router = APIRouter(
        responses={422: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
    )
    require_sign_in = RequireSignIn(cookie_name=settings.auth_cookie_name)
    require_browser_origin = RequireBrowserOrigin(settings=settings)

    router.include_router(health_router)
    router.include_router(
        auth_router,
        dependencies=[Depends(require_browser_origin)],
    )
    for protected in (github_router, review_router):
        router.include_router(
            protected,
            dependencies=[Depends(require_browser_origin), Depends(require_sign_in)],
            responses={401: {"model": ErrorResponse}},
        )
    return router
