from collections.abc import Callable, Coroutine

from fastapi import Request, Response
from fastapi.routing import APIRoute

from app.utils.responses import error_response

MAX_BODY_BYTES = 1024 * 1024


class BoundedRoute(APIRoute):
    """Reject POST bodies over 1 MiB while reading them, before anything parses them."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[object, object, Response]]:
        handler = super().get_route_handler()

        async def handle(request: Request) -> Response:
            if request.method != "POST":
                return await handler(request)
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > MAX_BODY_BYTES:
                    return error_response(413, "payload_too_large", "Request body exceeds 1 MiB")
                body.extend(chunk)

            # Replay the bounded bytes so FastAPI still validates the declared DTO.
            async def receive() -> dict[str, object]:
                return {"type": "http.request", "body": bytes(body), "more_body": False}

            return await handler(Request(request.scope, receive))

        return handle
