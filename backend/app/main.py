"""Galini API (modular monolith). `create_app` builds an isolated app so tests can run in parallel."""
from __future__ import annotations

import asyncio
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware

from app.core import auth
from app.core.config import Settings, load_settings
from app.core.database import Base, make_engine, make_session_factory
from app.core.security import MessageCipher
from app.modules.chat import models as _chat_models  # noqa: F401  (register tables)
from app.modules.chat.hub import Hub
from app.modules.chat.router import make_limiters
from app.modules.chat.router import router as chat_router
from app.modules.chat.router import ws_router as chat_ws_router
from app.modules.chat.service import ChatService
from app.modules.chat.translate import AnthropicTranslator, GeminiTranslator, Translator
from app.modules.chat.translation_router import router as translation_router
from app.modules.safety_plan import models as _plan_models  # noqa: F401  (register tables)
from app.modules.safety_plan.router import router as plan_router
from app.modules.privacy_mode import models as _privacy_models  # noqa: F401  (register tables)
from app.modules.privacy_mode.router import router as privacy_router
from app.shared import audit as _audit  # noqa: F401  (register tables)
from app.shared.errors import register_error_handlers


def create_app(settings: Settings | None = None, translator: Translator | None = None) -> FastAPI:
    settings = settings or load_settings()
    engine = make_engine(settings.database_url)
    session_factory = make_session_factory(engine)
    Base.metadata.create_all(engine)  # MVP only; use Alembic migrations before production

    service = ChatService(MessageCipher(settings.chat_key))

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if settings.demo_auth:
            db = session_factory()
            try:
                auth.seed_demo(db)
            finally:
                db.close()

        async def purge_loop() -> None:
            while True:
                await asyncio.sleep(60)
                db = session_factory()
                try:
                    await run_in_threadpool(service.purge_expired, db)
                finally:
                    db.close()

        task = asyncio.create_task(purge_loop())
        yield
        task.cancel()

    app = FastAPI(title="Galini API", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.session_factory = session_factory
    app.state.chat_service = service
    app.state.hub = Hub()
    app.state.limiters = make_limiters()
    # Prefer Gemini when configured, with Anthropic retained as a fallback provider.
    app.state.translator = translator or (
        GeminiTranslator(settings.gemini_api_key, settings.gemini_model) if settings.gemini_api_key
        else AnthropicTranslator(settings.anthropic_api_key, settings.translate_model) if settings.anthropic_api_key
        else None
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["content-type", "x-galini-csrf"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request.state.request_id = uuid.uuid4().hex[:12]
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"  # never cache private data
        return response

    register_error_handlers(app)
    app.include_router(auth.router)
    app.include_router(privacy_router)
    app.include_router(plan_router)
    app.include_router(translation_router)
    app.include_router(chat_router)
    app.include_router(chat_ws_router)

    @app.get("/healthz", include_in_schema=False)
    def healthz() -> dict:
        return {"status": "ok"}

    return app


# Run with:  uvicorn app.main:create_app --factory --reload
