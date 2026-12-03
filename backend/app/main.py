from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.auth import AuthError
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core import models as _models  # noqa: F401
from app.modules.assistant.router import router as assistant_router
from app.modules.auth.router import router as auth_router
from app.modules.evidence.router import router as evidence_router
from app.modules.evidence.storage import (
    check_vault_configuration,
    migrate_evidence,
    retry_file_deletions,
    upload_directory,
)
from app.modules.privacy_mode.router import router as privacy_router
from app.modules.safety_plan.router import router as safety_plan_router
from app.modules.support.router import router as support_router
from app.seed import seed_reference_data
from app.shared.http import error_payload, request_id_for

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    check_vault_configuration()
    upload_directory().mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    migrate_evidence(engine)
    db = SessionLocal()
    try:
        retry_file_deletions(db)
        seed_reference_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Galini API",
    version="0.1.0",
    description="Privacy-first digital protection platform API. Not an emergency service.",
    openapi_url="/api/v1/openapi.json",
    docs_url="/api/v1/docs",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token", "X-Request-Id"],
)


@app.middleware("http")
async def attach_request_id(request: Request, call_next):
    request_id = request_id_for(request)
    request.state.request_id = request_id
    response = await call_next(request)
    response.headers["X-Request-Id"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.exception_handler(AuthError)
async def auth_error_handler(request: Request, exc: AuthError):
    return JSONResponse(
        status_code=exc.status_code,
        content=error_payload(exc.code, exc.message, request_id_for(request)),
    )


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    mapping = {
        401: ("UNAUTHENTICATED", "Please sign in to continue."),
        403: ("FORBIDDEN", "You cannot take this action."),
        404: ("NOT_FOUND", "That information is not available."),
        409: ("CONFLICT", "Please review the submitted information."),
        413: ("FILE_TOO_LARGE", "That file is larger than the allowed size."),
        422: ("VALIDATION_ERROR", "Please review the submitted information."),
        423: ("SESSION_LOCKED", "This session is locked."),
        429: ("RATE_LIMITED", "Please wait a moment and try again."),
    }
    code, message = mapping.get(exc.status_code, ("REQUEST_FAILED", "Please try again."))
    if isinstance(exc.detail, str) and exc.detail.isupper():
        code = exc.detail
    return JSONResponse(
        status_code=exc.status_code,
        content=error_payload(code, message, request_id_for(request)),
    )


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content=error_payload(
            "VALIDATION_ERROR",
            "Please review the submitted information.",
            request_id_for(request),
        ),
    )


@app.get("/api/v1/health")
def health():
    return {"data": {"status": "ok", "product": "Galini"}}


@app.get("/", include_in_schema=False)
def root_health():
    # EthioDeploy's default health check requests GET /.
    return health()


app.include_router(auth_router, prefix="/api/v1")
app.include_router(assistant_router, prefix="/api/v1")
app.include_router(evidence_router, prefix="/api/v1")
app.include_router(support_router, prefix="/api/v1")
app.include_router(safety_plan_router, prefix="/api/v1")
app.include_router(privacy_router, prefix="/api/v1")
