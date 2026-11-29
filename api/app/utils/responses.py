import logging
from typing import Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException

from app.database import StorageUnavailable
from app.integrations.github.github_models import GitHubError
from app.services.auth.auth_errors import AuthError
from app.services.reviews.reviews_models import ReviewError

logger = logging.getLogger(__name__)


class SuccessResponse[T: BaseModel](BaseModel):
    success: Literal[True] = True
    data: T
    error: None = None


class ApiError(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    success: Literal[False] = False
    data: None = None
    error: ApiError


class ApiException(HTTPException):
    """An HTTP failure with a stable application error code."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(status_code=status_code, detail=message)
        self.code = code


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    body = ErrorResponse(error=ApiError(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(GitHubError)
    @app.exception_handler(ReviewError)
    async def handle_review_error(request: Request, exc: GitHubError | ReviewError) -> JSONResponse:
        response = error_response(exc.status, exc.code, str(exc))
        if exc.retry_after is not None:
            response.headers["Retry-After"] = str(exc.retry_after)
        return response

    @app.exception_handler(AuthError)
    async def handle_auth_error(request: Request, exc: AuthError) -> JSONResponse:
        response = error_response(exc.status, exc.code, exc.message)
        response.headers["Cache-Control"] = "no-store"
        if exc.status == 429:
            response.headers["Retry-After"] = "60"
        return response

    @app.exception_handler(StorageUnavailable)
    async def handle_storage_unavailable(request: Request, exc: StorageUnavailable) -> JSONResponse:
        response = error_response(503, "storage_unavailable", "Storage is temporarily unavailable")
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(HTTPException)
    async def handle_http_error(request: Request, exc: HTTPException) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        default_codes = {
            400: "bad_request",
            401: "unauthenticated",
            403: "forbidden",
            404: "not_found",
            405: "method_not_allowed",
            429: "rate_limited",
        }
        code = (
            exc.code
            if isinstance(exc, ApiException)
            else default_codes.get(exc.status_code, "request_failed")
        )
        response = error_response(exc.status_code, code, message)
        if exc.headers:
            response.headers.update(exc.headers)
        return response

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return error_response(422, "validation_error", "Request parameters or body are invalid")

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled request error", exc_info=exc)
        response = error_response(500, "internal_error", "Internal server error")
        if request.url.path.startswith("/reviews"):
            response.headers["Cache-Control"] = "no-store"
        return response
