from fastapi import APIRouter, Request

from app.routes.health.health_dto import HealthResponse
from app.utils.responses import ApiException, ErrorResponse, SuccessResponse

router = APIRouter(prefix="/health", tags=["health"])


@router.get(
    "", response_model=SuccessResponse[HealthResponse], responses={503: {"model": ErrorResponse}}
)
def health(request: Request) -> SuccessResponse[HealthResponse]:
    """Report whether the application initialised successfully."""
    if not request.app.state.healthy:
        raise ApiException(503, "app_unhealthy", "Application is unhealthy")
    return SuccessResponse(data=HealthResponse())
