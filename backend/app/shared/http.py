import uuid
from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse


def request_id_for(request: Request) -> str:
    existing = request.headers.get("x-request-id")
    if existing and len(existing) <= 64:
        return existing
    return str(uuid.uuid4())


def error_payload(code: str, message: str, request_id: str, details: dict[str, Any] | None = None) -> dict:
    body: dict[str, Any] = {"code": code, "message": message, "request_id": request_id}
    if details:
        body["details"] = details
    return {"error": body}


def error_response(
    status_code: int,
    code: str,
    message: str,
    request_id: str,
    details: dict[str, Any] | None = None,
) -> JSONResponse:
    return JSONResponse(status_code=status_code, content=error_payload(code, message, request_id, details))
