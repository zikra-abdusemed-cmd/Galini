"""Galini API (modular monolith). `create_app` builds an isolated app so tests can run in parallel."""
from __future__ import annotations

import asyncio
import logging
import os
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware

from app.core import auth
from app.core.config import Settings, load_settings
from app.core.database import Base, make_engine, make_session_factory, migrate_legacy_schema
from app.core import models as _core_models  # noqa: F401 (register shared tables)
from app.core.security import MessageCipher
from app.core.private_text import encrypt_private_text
from app.core.models import AssistantMessage, ConsultationRequest
from app.modules.chat import models as _chat_models  # noqa: F401  (register tables)
from app.modules.chat.hub import Hub
from app.modules.chat.router import make_limiters
from app.modules.chat.router import router as chat_router
from app.modules.chat.router import ws_router as chat_ws_router
from app.modules.chat.service import ChatService
from app.modules.chat.translate import (
    AnthropicTranslator,
    GeminiTranslator,
    GoogleCloudTranslationNMT,
    TranslationError,
    Translator,
)
from app.modules.chat.translation_router import router as translation_router
from app.modules.assistant.router import router as assistant_router
from app.modules.assistant.router import public_router as public_assistant_router
from app.modules.evidence.router import router as evidence_router
from app.modules.evidence.telegram import maintenance_loop as telegram_maintenance_loop
from app.modules.evidence.telegram import router as telegram_router
from app.modules.evidence.storage import CustodyWriteLock, check_vault_configuration, migrate_evidence, upload_directory
from app.modules.support.router import router as support_router
from app.modules.support.consultations import router as consultations_router
from app.modules.admin.router import router as admin_dashboard_router
from app.modules.professional_applications.router import router as professional_applications_router
from app.modules.safety_plan import models as _plan_models  # noqa: F401  (register tables)
from app.modules.safety_plan.router import router as plan_router
from app.modules.safety_plan.router import public_router as public_plan_router
from app.modules.privacy_mode import models as _privacy_models  # noqa: F401  (register tables)
from app.modules.privacy_mode.router import router as privacy_router
from app.shared import audit as _audit  # noqa: F401  (register tables)
from app.modules.evidence.storage import check_remote_storage
from app.seed import seed_demo_providers
from app.shared.errors import register_error_handlers


def create_app(settings: Settings | None = None, translator: Translator | None = None) -> FastAPI:
    settings = settings or load_settings()
    engine = make_engine(settings.database_url)
    session_factory = make_session_factory(engine)
    migrate_legacy_schema(engine)
    Base.metadata.create_all(engine)  # MVP only; use Alembic migrations before production

    service = ChatService(MessageCipher(settings.chat_key), demo_auth=settings.demo_auth)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        check_vault_configuration()
        upload_directory().mkdir(parents=True, exist_ok=True)
        migrate_evidence(engine)
        db = session_factory()
        try:
            # One-time, additive migration of legacy plaintext private text. IDs are part of
            # AES-GCM associated data; original values remain recoverable with GALINI_CHAT_KEY.
            for message in db.query(AssistantMessage).all():
                if not message.content.startswith("gcm1:"):
                    message.content = encrypt_private_text(message.content, key=settings.chat_key,
                                                            context=f"assistant:{message.id}")
            for referral in db.query(ConsultationRequest).all():
                if not referral.encrypted_message:
                    referral.encrypted_message = __import__("base64").urlsafe_b64encode(
                        MessageCipher(settings.chat_key).encrypt(referral.message, f"consultation:{referral.id}")
                    ).decode("ascii")
                    referral.message = "[encrypted]"
                if not referral.encrypted_contact_preference:
                    referral.encrypted_contact_preference = __import__("base64").urlsafe_b64encode(
                        MessageCipher(settings.chat_key).encrypt(referral.contact_preference, f"consultation-contact:{referral.id}")
                    ).decode("ascii")
                    referral.contact_preference = "[encrypted]"
            db.commit()
            if db.get(CustodyWriteLock, 1) is None:
                db.add(CustodyWriteLock(id=1))
                db.commit()
            seed_demo_providers(db)  # source-backed directory records, with legacy demos retired
            if settings.demo_auth:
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

        async def storage_self_check() -> None:
            # Reports a missing bucket or wrong key in the logs at startup instead of at the first upload.
            app.state.storage_status = "checking"
            problem = await run_in_threadpool(check_remote_storage)
            if problem:
                logging.getLogger("galini.evidence.storage").error("STORAGE MISCONFIGURED: %s", problem)
            app.state.storage_status = "unavailable" if problem else (
                "ok" if settings.evidence_storage_backend == "supabase" else "local")

        tasks = [asyncio.create_task(purge_loop()), asyncio.create_task(storage_self_check())]
        if settings.telegram_bot_token:
            # Removes Telegram chat files after their time limit and registers the bot's command menu.
            tasks.append(asyncio.create_task(telegram_maintenance_loop(session_factory, settings)))
        yield
        for task in tasks:
            task.cancel()

    app = FastAPI(title="Galini API", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.session_factory = session_factory
    app.state.chat_service = service
    app.state.hub = Hub()
    app.state.limiters = make_limiters()
    # Translation provider priority:
    # 1. Google Cloud Translation NMT (when explicitly enabled via GOOGLE_CLOUD_TRANSLATION_ENABLED=1)
    # 2. Gemini (existing, when GEMINI_API_KEY configured)
    # 3. Anthropic (existing fallback, when ANTHROPIC_API_KEY configured)
    # Google Cloud NMT is disabled by default until credentials and privacy approval are in place.
    if translator is not None:
        app.state.translator = translator
    elif settings.google_cloud_translation_enabled and settings.google_cloud_project_id:
        try:
            app.state.translator = GoogleCloudTranslationNMT(
                project_id=settings.google_cloud_project_id,
                location=settings.google_cloud_translation_location,
            )
        except TranslationError:
            app.state.translator = (
                GeminiTranslator(settings.gemini_api_key, settings.gemini_model)
                if settings.gemini_api_key
                else AnthropicTranslator(settings.anthropic_api_key, settings.translate_model)
                if settings.anthropic_api_key
                else None
            )
    else:
        app.state.translator = (
            GeminiTranslator(settings.gemini_api_key, settings.gemini_model)
            if settings.gemini_api_key
            else AnthropicTranslator(settings.anthropic_api_key, settings.translate_model)
            if settings.anthropic_api_key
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
            response.headers.setdefault("Cache-Control", "no-store")  # never cache private data
        return response

    register_error_handlers(app)
    app.include_router(auth.router)
    app.include_router(assistant_router, prefix="/api/v1")
    app.include_router(public_assistant_router, prefix="/api/v1")
    app.include_router(evidence_router, prefix="/api/v1")
    app.include_router(telegram_router)
    app.include_router(support_router, prefix="/api/v1")
    app.include_router(consultations_router, prefix="/api/v1")
    app.include_router(admin_dashboard_router, prefix="/api/v1")
    app.include_router(professional_applications_router, prefix="/api/v1")
    app.include_router(privacy_router)
    app.include_router(plan_router)
    app.include_router(public_plan_router)
    app.include_router(translation_router)
    app.include_router(chat_router)
    app.include_router(chat_ws_router)

    @app.get("/api/v1/health")
    def health() -> dict:
        # The deployed commit lets you confirm the website and the Telegram webhook use the same API.
        version = (os.environ.get("RENDER_GIT_COMMIT") or os.environ.get("GALINI_VERSION") or "")[:7]
        storage = getattr(app.state, "storage_status", "checking")  # ok | local | unavailable | checking
        return {"data": {"status": "ok", "product": "Galini", "version": version or None, "storage": storage}}

    @app.get("/healthz", include_in_schema=False)
    def healthz() -> dict:
        return {"status": "ok"}

    return app


# Render and simple deployments use the module-level application; tests may use create_app().
app = create_app()

# Run with:  uvicorn app.main:app --reload
