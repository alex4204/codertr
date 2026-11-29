from collections.abc import Callable, Coroutine
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Header, Query, Request, Response
from fastapi.routing import APIRoute

from app.auth import CurrentIdentity
from app.dependencies import (
    CodeServiceDependency,
    ReviewServiceDependency,
    VoiceServiceDependency,
)
from app.integrations.elevenlabs.elevenlabs_sdk_realtime import REALTIME_WEBSOCKET_URL
from app.integrations.github.github_models import Changes, Diff, Side, TreeListing
from app.routes.reviews.reviews_dto import (
    FileResponse,
    ReadinessResponse,
    RealtimeConnection,
    ReferenceResponse,
    ReviewResponse,
    ReviewsResponse,
    SearchResponse,
    StartResponse,
)
from app.services.reviews.reviews_models import CreateReview, EndReview, Highlight, ReviewResults
from app.utils.responses import ErrorResponse, SuccessResponse, error_response

MAX_REVIEW_BODY_BYTES = 1024 * 1024
PathQuery = Annotated[str, Query(min_length=1, max_length=1024)]


class BoundedReviewRoute(APIRoute):
    def get_route_handler(self) -> Callable[[Request], Coroutine[object, object, Response]]:
        handler = super().get_route_handler()

        async def handle(request: Request) -> Response:
            if request.method != "POST":
                return await handler(request)
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > MAX_REVIEW_BODY_BYTES:
                    return error_response(413, "payload_too_large", "Review request exceeds 1 MiB")
                body.extend(chunk)

            # Replay the bounded bytes so FastAPI still validates the declared DTO.
            async def receive() -> dict[str, object]:
                return {"type": "http.request", "body": bytes(body), "more_body": False}

            return await handler(Request(request.scope, receive))

        return handle


router = APIRouter(
    prefix="/reviews",
    tags=["reviews"],
    route_class=BoundedReviewRoute,
    responses={status: {"model": ErrorResponse} for status in (404, 409, 410, 413, 429, 502, 503)},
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
    idempotency_key: Annotated[UUID, Header(alias="Idempotency-Key")],
    identity: CurrentIdentity,
) -> SuccessResponse[ReviewResponse]:
    review = await reviews.create_review(
        identity.user_id, idempotency_key, body, token=identity.github_token
    )
    return SuccessResponse(data=ReviewResponse(review=review))


@router.get("")
async def list_reviews(
    reviews: ReviewServiceDependency,
    identity: CurrentIdentity,
) -> SuccessResponse[ReviewsResponse]:
    return SuccessResponse(
        data=ReviewsResponse(reviews=await reviews.list_reviews(identity.user_id))
    )


@router.get("/{review_id}")
async def get_review(
    reviews: ReviewServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[ReviewResponse]:
    return SuccessResponse(
        data=ReviewResponse(review=await reviews.get_review(review_id, identity.user_id))
    )


@router.post("/{review_id}/start")
async def start(
    voice: VoiceServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[StartResponse]:
    review, credential = await voice.start_call(review_id, identity.user_id)
    return SuccessResponse(
        data=StartResponse(
            review=review,
            realtime=RealtimeConnection(
                client_secret=credential.value.get_secret_value(),
                expires_at=credential.expires_at,
                model=voice.settings.elevenlabs_realtime_model,
                websocket_url=REALTIME_WEBSOCKET_URL,
            ),
            max_duration_seconds=voice.settings.review_max_duration_seconds,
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
    voice: VoiceServiceDependency, review_id: UUID, body: EndReview, identity: CurrentIdentity
) -> SuccessResponse[ReviewResponse]:
    return SuccessResponse(
        data=ReviewResponse(review=await voice.end_call(review_id, identity.user_id, body))
    )


@router.get("/{review_id}/results")
async def results(
    reviews: ReviewServiceDependency, review_id: UUID, identity: CurrentIdentity
) -> SuccessResponse[ReviewResults]:
    return SuccessResponse(data=await reviews.get_results(review_id, identity.user_id))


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
