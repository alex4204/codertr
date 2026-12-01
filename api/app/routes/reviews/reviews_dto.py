from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.integrations.github.github_models import File, SearchMatch
from app.services.reviews.reviews_models import FileReference, Review


class ReadinessResponse(BaseModel):
    available: bool
    code: str | None


class ReviewResponse(BaseModel):
    review: Review


class ReviewsResponse(BaseModel):
    reviews: list[Review]
    # How many reviews the user has across every page.
    total: int
    # How many reviews each user can keep, so the web can show the limit before creating.
    max_reviews: int


class DeletedResponse(BaseModel):
    review_id: UUID


class RealtimeConnection(BaseModel):
    client_secret: str = Field(repr=False)
    expires_at: int
    model: str
    websocket_url: str
    # The minted session settings, which the browser client resends on connect.
    session: dict[str, Any]


class StartResponse(ReviewResponse):
    realtime: RealtimeConnection
    max_duration_seconds: int


class FileResponse(BaseModel):
    file: File


class SearchResponse(BaseModel):
    matches: list[SearchMatch]


class ReferenceResponse(BaseModel):
    reference: FileReference
