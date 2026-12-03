from datetime import UTC, datetime

from fastapi import APIRouter, Request, Response

from app.config import AuthConfig
from app.dependencies import AuthServiceDependency, ConfigDependency
from app.middleware.guards.auth import CurrentIdentity
from app.routes.auth.auth_dto import (
    GitHubCallback,
    GitHubStartResponse,
    LogoutResponse,
    SessionResponse,
    UserResponse,
)
from app.services.auth.auth import OAUTH_ATTEMPT_SECONDS, Identity
from app.utils.errors import AppError
from app.utils.responses import ErrorResponse, SuccessResponse, error_response

router = APIRouter(
    prefix="/auth",
    tags=["auth"],
    responses={
        status: {"model": ErrorResponse} for status in (400, 401, 403, 413, 415, 429, 502, 503)
    },
)


def _snapshot(identity: Identity) -> SessionResponse:
    return SessionResponse(
        user=UserResponse(id=identity.user_id, github_login=identity.github_login),
        expires_at=identity.expires_at,
    )


def _set_session(response: Response, auth: AuthConfig, token: str, expires_at: datetime) -> None:
    response.set_cookie(
        auth.session_cookie,
        token,
        max_age=max(0, int((expires_at - datetime.now(UTC)).total_seconds())),
        expires=expires_at,
        path="/",
        secure=auth.cookie_secure,
        httponly=True,
        samesite="strict",
    )


def _clear_session(response: Response, auth: AuthConfig) -> None:
    response.delete_cookie(
        auth.session_cookie, path="/", secure=auth.cookie_secure, httponly=True, samesite="strict"
    )


def _set_sign_in(response: Response, auth: AuthConfig, nonce: str) -> None:
    response.set_cookie(
        auth.sign_in_cookie,
        nonce,
        max_age=OAUTH_ATTEMPT_SECONDS,
        path="/",
        secure=auth.cookie_secure,
        httponly=True,
        samesite="lax",
    )


def _clear_sign_in(response: Response, auth: AuthConfig) -> None:
    response.delete_cookie(
        auth.sign_in_cookie, path="/", secure=auth.cookie_secure, httponly=True, samesite="lax"
    )


@router.post("/github/start")
async def github_start(
    service: AuthServiceDependency, config: ConfigDependency, request: Request, response: Response
) -> SuccessResponse[GitHubStartResponse]:
    authorization_url, nonce = await service.begin_sign_in(
        request.client.host if request.client else "unknown",
        request.cookies.get(config.auth.session_cookie),
    )
    _set_sign_in(response, config.auth, nonce)
    return SuccessResponse(data=GitHubStartResponse(authorization_url=authorization_url))


@router.post("/github/callback", response_model=SuccessResponse[SessionResponse])
async def github_callback(
    service: AuthServiceDependency,
    config: ConfigDependency,
    body: GitHubCallback,
    request: Request,
    response: Response,
) -> SuccessResponse[SessionResponse] | Response:
    try:
        token, identity = await service.finish_sign_in(
            body.code, body.state, request.cookies.get(config.auth.sign_in_cookie)
        )
    except AppError as exc:
        failure = error_response(exc.status, exc.code, exc.message)
        if exc.code in {"github_oauth_denied", "github_oauth_failed"}:
            _clear_sign_in(failure, config.auth)
        return failure
    _clear_sign_in(response, config.auth)
    _set_session(response, config.auth, token, identity.expires_at)
    return SuccessResponse(data=_snapshot(identity))


@router.get("/session", response_model=SuccessResponse[SessionResponse])
async def session(
    service: AuthServiceDependency, config: ConfigDependency, request: Request
) -> SuccessResponse[SessionResponse]:
    identity = await service.get_identity(request.cookies.get(config.auth.session_cookie))
    return SuccessResponse(data=_snapshot(identity))


@router.post("/logout", response_model=SuccessResponse[LogoutResponse])
async def logout(
    service: AuthServiceDependency, config: ConfigDependency, request: Request, response: Response
) -> SuccessResponse[LogoutResponse]:
    await service.sign_out(request.cookies.get(config.auth.session_cookie))
    _clear_session(response, config.auth)
    return SuccessResponse(data=LogoutResponse())


@router.post("/logout-all", response_model=SuccessResponse[LogoutResponse])
async def logout_all(
    service: AuthServiceDependency,
    config: ConfigDependency,
    identity: CurrentIdentity,
    response: Response,
) -> SuccessResponse[LogoutResponse]:
    await service.sign_out_everywhere(identity.user_id)
    _clear_session(response, config.auth)
    return SuccessResponse(data=LogoutResponse())
