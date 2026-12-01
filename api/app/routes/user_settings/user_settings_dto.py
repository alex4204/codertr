from pydantic import BaseModel

from app.services.user_settings.user_settings_models import Voice


class VoicesResponse(BaseModel):
    voices: list[Voice]
    # The voice a user gets until they choose one.
    default_voice: str
