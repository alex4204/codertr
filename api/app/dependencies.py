from typing import Annotated, TypedDict, cast

from fastapi import Depends, Request

from app.config import Settings
from app.services.auth.auth import AuthService
from app.services.code.code import CodeService
from app.services.reviews.reviews import ReviewService
from app.services.summaries.summaries import SummaryService
from app.services.user.user import UserService
from app.services.voice.voice import VoiceService


class AppServices(TypedDict):
    auth_service: AuthService
    review_service: ReviewService
    voice_service: VoiceService
    code_service: CodeService
    user_service: UserService
    summary_service: SummaryService


def get_app_settings(request: Request) -> Settings:
    return cast(Settings, request.app.state.settings)


def get_auth_service(request: Request) -> AuthService:
    return cast(AuthService, request.state.auth_service)


def get_review_service(request: Request) -> ReviewService:
    return cast(ReviewService, request.state.review_service)


def get_voice_service(request: Request) -> VoiceService:
    return cast(VoiceService, request.state.voice_service)


def get_code_service(request: Request) -> CodeService:
    return cast(CodeService, request.state.code_service)


def get_user_service(request: Request) -> UserService:
    return cast(UserService, request.state.user_service)


def get_summary_service(request: Request) -> SummaryService:
    return cast(SummaryService, request.state.summary_service)


SettingsDependency = Annotated[Settings, Depends(get_app_settings)]
AuthServiceDependency = Annotated[AuthService, Depends(get_auth_service)]
ReviewServiceDependency = Annotated[ReviewService, Depends(get_review_service)]
VoiceServiceDependency = Annotated[VoiceService, Depends(get_voice_service)]
CodeServiceDependency = Annotated[CodeService, Depends(get_code_service)]
UserServiceDependency = Annotated[UserService, Depends(get_user_service)]
SummaryServiceDependency = Annotated[SummaryService, Depends(get_summary_service)]
