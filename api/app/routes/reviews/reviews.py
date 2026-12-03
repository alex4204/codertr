from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Query

from app.dependencies import (
    CodeServiceDependency,
    ConfigDependency,
    ReviewServiceDependency,
    SummaryServiceDependency,
    VoiceServiceDependency,
)
from app.integrations.elevenlabs.elevenlabs import REALTIME_WEBSOCKET_URL
from app.integrations.github.github_models import Changes, Diff, Side, TreeListing
from app.middleware.guards.auth import CurrentIdentity
from app.routes.reviews.reviews_dto import (
    DeletedResponse,
    FileResponse,
    ReadinessResponse,
    RealtimeConnection,
    ReferenceResponse,
    ReviewResponse,
    ReviewsResponse,
    SearchResponse,
    StartResponse,
)
from app.services.reviews.reviews import MAX_REVIEWS_PER_USER
from app.services.reviews.reviews_models import CreateReview, EndReview, Highlight, ReviewResults
from app.utils.responses import ErrorResponse, SuccessResponse

PathQuery = Annotated[str, Query(min_length=1, max_length=1024)]


router = APIRouter(
    prefix="/reviews",
    tags=["reviews"],
    responses={status: {"model": ErrorResponse} for status in (404, 409, 413, 429, 502, 503)},
)


@router.get("/readiness")
async def readiness(voice: VoiceServiceDependency) -> SuccessResponse[ReadinessResponse]:
    available = voice.available
    return SuccessResponse(
        data=ReadinessResponse(
            available=available, code=None if available else "integration_unavailable"
        )
    )


@router.post("", status_code=201)
async def create_review(
    reviews: ReviewServiceDependency,
    body: CreateReview,
    identity: CurrentIdentity,
) -> SuccessResponse[ReviewResponse]:
    review = await reviews.create_review(identity.user_id, body, token=identity.github_token)
    return SuccessResponse(data=ReviewResponse(review=review))


@router.get("")
async def list_reviews(
    reviews: ReviewServiceDependency,
    identity: CurrentIdentity,
    limit: Annotated[int, Query(ge=1, le=MAX_REVIEWS_PER_USER)] = 10,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> SuccessResponse[ReviewsResponse]:
    page, total = await reviews.list_reviews(identity.user_id, limit=limit, offset=offset)
    return SuccessResponse(
        data=ReviewsResponse(reviews=page, total=total, max_reviews=MAX_REVIEWS_PER_USER)
    )


@router.get("/{review_id}")
async def get_review(
    reviews: ReviewServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[ReviewResponse]:
    return SuccessResponse(
        data=ReviewResponse(review=await reviews.get_review(review_id, identity.user_id))
    )


@router.delete("/{review_id}")
async def delete_review(
    reviews: ReviewServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[DeletedResponse]:
    await reviews.delete_review(review_id, identity.user_id)
    return SuccessResponse(data=DeletedResponse(review_id=review_id))


@router.post("/{review_id}/start")
async def start(
    voice: VoiceServiceDependency,
    config: ConfigDependency,
    review_id: UUID,
    identity: CurrentIdentity,
) -> SuccessResponse[StartResponse]:
    review, credential = await voice.start_call(
        review_id, identity.user_id, token=identity.github_token
    )
    return SuccessResponse(
        data=StartResponse(
            review=review,
            realtime=RealtimeConnection(
                client_secret=credential.value.get_secret_value(),
                expires_at=credential.expires_at,
                model=config.elevenlabs.realtime_model,
                websocket_url=REALTIME_WEBSOCKET_URL,
                session=credential.session,
            ),
            max_duration_seconds=config.review.max_duration_seconds,
        )
    )


@router.post("/{review_id}/connected")
async def connected(
    voice: VoiceServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[ReviewResponse]:
    return SuccessResponse(
        data=ReviewResponse(review=await voice.confirm_connected(review_id, identity.user_id))
    )


@router.post("/{review_id}/end")
async def end(
    voice: VoiceServiceDependency,
    summaries: SummaryServiceDependency,
    background: BackgroundTasks,
    review_id: UUID,
    body: EndReview,
    identity: CurrentIdentity,
) -> SuccessResponse[ReviewResponse]:
    review = await voice.end_call(review_id, identity.user_id, body)
    # Runs after the response is sent, and does nothing unless the summary is pending.
    background.add_task(summaries.write_summary, review_id, identity.user_id)
    return SuccessResponse(data=ReviewResponse(review=review))


@router.get("/{review_id}/results")
async def results(
    voice: VoiceServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[ReviewResults]:
    return SuccessResponse(data=await voice.get_results(review_id, identity.user_id))


@router.get("/{review_id}/tree")
async def tree(
    code: CodeServiceDependency,
    review_id: UUID,
    identity: CurrentIdentity,
    path: Annotated[str, Query(max_length=1024)] = "",
) -> SuccessResponse[TreeListing]:
    return SuccessResponse(
        data=await code.list_directory(
            review_id, identity.user_id, path, token=identity.github_token
        )
    )


@router.get("/{review_id}/file")
async def file(
    code: CodeServiceDependency,
    review_id: UUID,
    path: PathQuery,
    identity: CurrentIdentity,
    side: Side = "head",
) -> SuccessResponse[FileResponse]:
    return SuccessResponse(
        data=FileResponse(
            file=await code.read_file(
                review_id, identity.user_id, path, side, token=identity.github_token
            )
        )
    )


@router.get("/{review_id}/search")
async def search(
    code: CodeServiceDependency,
    review_id: UUID,
    q: Annotated[str, Query(min_length=1, max_length=200)],
    identity: CurrentIdentity,
) -> SuccessResponse[SearchResponse]:
    return SuccessResponse(
        data=SearchResponse(
            matches=await code.search_code(
                review_id, identity.user_id, q, token=identity.github_token
            )
        )
    )


@router.get("/{review_id}/changes")
async def changes(
    code: CodeServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[Changes]:
    return SuccessResponse(
        data=await code.list_changes(review_id, identity.user_id, token=identity.github_token)
    )


@router.get("/{review_id}/diff")
async def diff(
    code: CodeServiceDependency, review_id: UUID, path: PathQuery, identity: CurrentIdentity
) -> SuccessResponse[Diff]:
    return SuccessResponse(
        data=await code.read_diff(review_id, identity.user_id, path, token=identity.github_token)
    )


@router.post("/{review_id}/references")
async def reference(
    voice: VoiceServiceDependency, review_id: UUID, body: Highlight, identity: CurrentIdentity
) -> SuccessResponse[ReferenceResponse]:
    return SuccessResponse(
        data=ReferenceResponse(
            reference=await voice.save_highlight(
                review_id, identity.user_id, body, token=identity.github_token
            )
        )
    )
