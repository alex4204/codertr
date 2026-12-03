from pydantic import BaseModel, ConfigDict, Field


class Voice(BaseModel):
    """A reviewer voice the user can choose. `id` is the ElevenLabs voice ID."""

    id: str
    name: str
    description: str
    # A short public MP3 sample, so the user can hear the voice before choosing it.
    preview_url: str | None


class UserSettings(BaseModel):
    voice: str


class UpdateSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    voice: str = Field(min_length=1, max_length=64)
