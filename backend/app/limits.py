"""Bound inbound work before parsing, including requests with no advertised length."""
from collections import deque
from time import monotonic

from starlette.datastructures import Headers
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse


class RequestLimits:
    def __init__(self, app):
        self.app = app
        self.attempts = deque()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in {"GET", "OPTIONS", "HEAD"}:
            return await self.app(scope, receive, send)
        headers = Headers(scope=scope)
        path = scope["path"].rstrip("/")
        sensitive = path in {"/api/auth/register", "/api/auth/login", "/api/privacy"}
        multipart = headers.get("content-type", "").lower().startswith("multipart/")
        limit = 8192 if sensitive else (11 if multipart else 64) * 1024**2
        try:
            length = int(headers.get("content-length", "0"))
        except ValueError:
            length = -1
        if not 0 <= length <= limit:
            return await JSONResponse({"detail": "Request too large."}, 413)(scope, receive, send)
        if sensitive:
            now = monotonic()
            while self.attempts and self.attempts[0] <= now - 60:
                self.attempts.popleft()
            if len(self.attempts) >= 12:
                return await JSONResponse({"detail": "Too many attempts. Try again in a minute."},
                                          429, headers={"Retry-After": "60"})(scope, receive, send)
            self.attempts.append(now)

        async def response(message):
            if sensitive and message["type"] == "http.response.start" and message["status"] < 400:
                if now in self.attempts:
                    self.attempts.remove(now)
            await send(message)

        total = 0

        async def limited():
            nonlocal total
            message = await receive()
            total += len(message.get("body", b""))
            if total > limit:
                raise HTTPException(413, "Request too large.")
            return message

        await self.app(scope, limited, response)
