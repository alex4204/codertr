from fastapi import APIRouter

from app.dependencies import UserServiceDependency
from app.middleware.guards.auth import CurrentIdentity
from app.routes.user.user_dto import VoicesResponse
from app.services.user.user import VOICES
from app.services.user.user_models import UpdateSettings, UserSettings
from app.utils.responses import SuccessResponse

router = APIRouter(tags=["settings"])


@router.get("/voices")
async def voices(user: UserServiceDependency) -> SuccessResponse[VoicesResponse]:
    return SuccessResponse(
        data=VoicesResponse(voices=list(VOICES), default_voice=user.default_voice)
    )


@router.get("/me/settings")
async def get_settings(
    user: UserServiceDependency, identity: CurrentIdentity
) -> SuccessResponse[UserSettings]:
    return SuccessResponse(data=await user.get_settings(identity.user_id))


@router.patch("/me/settings")
async def update_settings(
    user: UserServiceDependency, body: UpdateSettings, identity: CurrentIdentity
) -> SuccessResponse[UserSettings]:
    return SuccessResponse(data=await user.update_settings(identity.user_id, body))
