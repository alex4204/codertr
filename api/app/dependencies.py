from typing import Annotated, TypedDict, cast

from fastapi import Depends, Request

from app.services.auth.auth import AuthService
from app.services.reviews.reviews import ReviewService


class AppServices(TypedDict):
    auth_service: AuthService
    review_service: ReviewService


async def get_auth_service(request: Request) -> AuthService:
    return cast(AuthService, request.state.auth_service)


async def get_review_service(request: Request) -> ReviewService:
    return cast(ReviewService, request.state.review_service)


AuthServiceDependency = Annotated[AuthService, Depends(get_auth_service)]
ReviewServiceDependency = Annotated[ReviewService, Depends(get_review_service)]
