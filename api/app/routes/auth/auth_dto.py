from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class GitHubStartResponse(BaseModel):
    authorization_url: str


class GitHubCallback(BaseModel):
    model_config = ConfigDict(extra="forbid")
    state: str = Field(min_length=43, max_length=43)
    code: str | None = Field(default=None, min_length=1, max_length=512)
    error: Literal["access_denied"] | None = None

    @model_validator(mode="after")
    def validate_result(self) -> Self:
        if (self.code is None) == (self.error is None):
            raise ValueError("Provide either the authorization code or a denial")
        return self


class UserResponse(BaseModel):
    id: UUID
    github_login: str


class SessionResponse(BaseModel):
    user: UserResponse
    expires_at: datetime


class LogoutResponse(BaseModel):
    logged_out: bool = True
