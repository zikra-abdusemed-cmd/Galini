"""Consistent error envelope. Error bodies never echo user input, stack traces, or message content."""
from __future__ import annotations

import re
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class AppError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def _body(code: str, message: str, request: Request) -> dict:
    rid = getattr(request.state, "request_id", None) or uuid.uuid4().hex[:12]
    return {"error": {"code": code, "message": message, "request_id": rid}}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(_body(exc.code, exc.message, request), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            _body("VALIDATION_ERROR", "Please review the submitted information.", request),
            status_code=422,
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        # Routes raise HTTPException(detail="SOME_CODE"); keep that stable code so clients can translate it.
        detail = exc.detail if isinstance(exc.detail, str) else ""
        code = detail if re.fullmatch(r"[A-Z][A-Z0-9_]{2,63}", detail) else (
            {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED", 413: "FILE_TOO_LARGE"}.get(exc.status_code, "HTTP_ERROR"))
        return JSONResponse(_body(code, "The request could not be completed.", request), status_code=exc.status_code)

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception) -> JSONResponse:
        # Deliberately generic: no exception text, which could contain sensitive data.
        return JSONResponse(_body("INTERNAL_ERROR", "Something went wrong. Please try again.", request), status_code=500)
