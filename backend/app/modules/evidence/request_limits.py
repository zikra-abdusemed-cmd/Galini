"""Bound Evidence Vault request bodies before FastAPI parses a form or JSON."""

from fastapi import HTTPException, Request
from fastapi.routing import APIRoute
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.formparsers import MultiPartException

from app.core.config import get_settings


class EvidenceRequestRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()

        async def bounded(request: Request):
            if request.method not in {"POST", "PATCH"}:
                return await handle(request)
            media_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
            limit = 256 * 1024
            if media_type == "multipart/form-data":
                limit += get_settings().max_upload_bytes
            length = request.headers.get("content-length")
            if length is not None and length.isascii() and length.isdecimal():
                if len(length.lstrip("0")) > len(str(limit)) or int(length.lstrip("0") or "0") > limit:
                    raise HTTPException(status_code=413, detail="FILE_TOO_LARGE")

            received = 0

            async def receive():
                nonlocal received
                message = await request.receive()
                received += len(message.get("body", b""))
                if received > limit:
                    # Starlette closes any spooled files when parsing raises this exception.
                    raise MultiPartException("Evidence request exceeds the size limit")
                return message

            try:
                return await handle(Request(request.scope, receive))
            except StarletteHTTPException:
                if received > limit:
                    raise HTTPException(status_code=413, detail="FILE_TOO_LARGE") from None
                raise

        return bounded
