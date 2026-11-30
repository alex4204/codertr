from datetime import UTC, datetime

from fastapi import APIRouter, Request, Response

from app.auth import AUTH_SECURITY_SCHEME, CurrentIdentity
from app.config import Settings
from app.dependencies import AuthServiceDependency
from app.routes.auth.auth_dto import (
    GitHubCallback,
    GitHubStartResponse,
    LogoutResponse,
    SessionResponse,
    UserResponse,
)
from app.services.auth.auth import OAUTH_ATTEMPT_SECONDS, Identity
from app.utils.body_limit import BoundedRoute
from app.utils.errors import AppError
from app.utils.responses import ErrorResponse, SuccessResponse, error_response

router = APIRouter(
    prefix="/auth",
    tags=["auth"],
    route_class=BoundedRoute,
    responses={
        status: {"model": ErrorResponse} for status in (400, 401, 403, 413, 415, 429, 502, 503)
    },
)


def _snapshot(identity: Identity) -> SessionResponse:
    return SessionResponse(
        user=UserResponse(id=identity.user_id, github_login=identity.github_login),
        expires_at=identity.expires_at,
    )


def _clear_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        settings.auth_cookie_name,
        path="/",
        secure=settings.auth_cookie_secure,
        httponly=True,
        samesite="strict",
    )


def _clear_attempt(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        settings.github_oauth_cookie_name,
        path="/",
        secure=settings.auth_cookie_secure,
        httponly=True,
        samesite="lax",
    )


@router.post("/github/start")
async def github_start(
    service: AuthServiceDependency, request: Request, response: Response
) -> SuccessResponse[GitHubStartResponse]:
    authorization_url, nonce = await service.begin_sign_in(
        request.client.host if request.client else "unknown",
        request.cookies.get(service.settings.auth_cookie_name),
    )
    response.set_cookie(
        service.settings.github_oauth_cookie_name,
        nonce,
        max_age=OAUTH_ATTEMPT_SECONDS,
        path="/",
        secure=service.settings.auth_cookie_secure,
        httponly=True,
        samesite="lax",
    )
    return SuccessResponse(data=GitHubStartResponse(authorization_url=authorization_url))


@router.post("/github/callback", response_model=SuccessResponse[SessionResponse])
async def github_callback(
    service: AuthServiceDependency, body: GitHubCallback, request: Request, response: Response
) -> SuccessResponse[SessionResponse] | Response:
    try:
        token, identity = await service.finish_sign_in(
            body.code,
            body.state,
            request.cookies.get(service.settings.github_oauth_cookie_name),
        )
    except AppError as exc:
        failure = error_response(exc.status, exc.code, exc.message)
        if exc.code in {"github_oauth_denied", "github_oauth_failed"}:
            _clear_attempt(failure, service.settings)
        return failure
    _clear_attempt(response, service.settings)
    response.set_cookie(
        service.settings.auth_cookie_name,
        token,
        max_age=max(0, int((identity.expires_at - datetime.now(UTC)).total_seconds())),
        expires=identity.expires_at,
        path="/",
        secure=service.settings.auth_cookie_secure,
        httponly=True,
        samesite="strict",
    )
    return SuccessResponse(data=_snapshot(identity))


@router.get("/session", response_model=SuccessResponse[SessionResponse])
async def session(
    service: AuthServiceDependency, request: Request
) -> SuccessResponse[SessionResponse]:
    identity = await service.get_identity(request.cookies.get(service.settings.auth_cookie_name))
    return SuccessResponse(data=_snapshot(identity))


@router.post("/logout", response_model=SuccessResponse[LogoutResponse])
async def logout(
    service: AuthServiceDependency, request: Request, response: Response
) -> SuccessResponse[LogoutResponse]:
    await service.sign_out(request.cookies.get(service.settings.auth_cookie_name))
    _clear_cookie(response, service.settings)
    return SuccessResponse(data=LogoutResponse())


@router.post(
    "/logout-all",
    response_model=SuccessResponse[LogoutResponse],
    openapi_extra={"security": [{AUTH_SECURITY_SCHEME: []}]},
)
async def logout_all(
    service: AuthServiceDependency, identity: CurrentIdentity, response: Response
) -> SuccessResponse[LogoutResponse]:
    await service.sign_out_everywhere(identity.user_id)
    _clear_cookie(response, service.settings)
    return SuccessResponse(data=LogoutResponse())
