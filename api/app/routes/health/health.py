from fastapi import APIRouter, Request

from app.routes.health.health_dto import HealthResponse
from app.utils.errors import AppError
from app.utils.responses import ErrorResponse, SuccessResponse

router = APIRouter(prefix="/health", tags=["health"])


@router.get(
    "", response_model=SuccessResponse[HealthResponse], responses={503: {"model": ErrorResponse}}
)
def health(request: Request) -> SuccessResponse[HealthResponse]:
    """Report whether the application initialised successfully."""
    if not request.app.state.healthy:
        raise AppError(
            "app_unhealthy", "The API couldn't start. Check its configuration and logs.", 503
        )
    return SuccessResponse(data=HealthResponse())
