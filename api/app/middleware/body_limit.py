from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.utils.responses import error_response

MAX_BODY_BYTES = 1024 * 1024


class BodyLimit:
    """Reject request bodies over `max_bytes` while reading them, before anything parses them."""

    def __init__(self, app: ASGIApp, *, max_bytes: int = MAX_BODY_BYTES) -> None:
        self._app = app
        self._max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return
        body = bytearray()
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            if len(body) > self._max_bytes:
                response = error_response(413, "payload_too_large", "Request body exceeds 1 MiB")
                await response(scope, receive, send)
                return
            more_body = message.get("more_body", False)
        replayed = False

        # Replay the bounded bytes once, then pass on later messages such as a disconnect.
        async def replay() -> Message:
            nonlocal replayed
            if replayed:
                return await receive()
            replayed = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self._app(scope, replay, send)
