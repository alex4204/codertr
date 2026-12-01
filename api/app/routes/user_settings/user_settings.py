from fastapi import APIRouter

from app.dependencies import UserSettingsServiceDependency
from app.middleware.guards.auth import CurrentIdentity
from app.routes.user_settings.user_settings_dto import VoicesResponse
from app.services.user_settings.user_settings import VOICES
from app.services.user_settings.user_settings_models import UpdateSettings, UserSettings
from app.utils.responses import SuccessResponse

router = APIRouter(tags=["settings"])


@router.get("/voices")
async def voices(user_settings: UserSettingsServiceDependency) -> SuccessResponse[VoicesResponse]:
    return SuccessResponse(
        data=VoicesResponse(voices=list(VOICES), default_voice=user_settings.default_voice)
    )


@router.get("/me/settings")
async def get_settings(
    user_settings: UserSettingsServiceDependency, identity: CurrentIdentity
) -> SuccessResponse[UserSettings]:
    return SuccessResponse(data=await user_settings.get_settings(identity.user_id))


@router.patch("/me/settings")
async def update_settings(
    user_settings: UserSettingsServiceDependency, body: UpdateSettings, identity: CurrentIdentity
) -> SuccessResponse[UserSettings]:
    return SuccessResponse(data=await user_settings.update_settings(identity.user_id, body))
