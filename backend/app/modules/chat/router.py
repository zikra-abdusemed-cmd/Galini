"""Chat HTTP + WebSocket API under /api/v1/chat. Auth/CSRF come from the shared layer."""
from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.core.auth import COOKIE_NAME, User, current_user, require_csrf_header, user_from_cookie
from app.core.database import get_db
from app.core.roles import can_use_chat
from app.core.security import hash_token
from app.modules.chat import schemas
from app.modules.chat.service import ChatService
from app.shared.errors import AppError

router = APIRouter(prefix="/api/v1/chat", tags=["chat"], dependencies=[Depends(require_csrf_header)])
ws_router = APIRouter(prefix="/api/v1/chat", tags=["chat"])  # no CSRF dependency (WebSocket)


class _RateLimiter:
    def __init__(self, limit: int, window: float) -> None:
        self.limit, self.window = limit, window
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        q = self._hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            raise AppError(429, "RATE_LIMITED", "You're sending messages quickly. Please wait a moment.")
        q.append(now)


def make_limiters() -> dict[str, _RateLimiter]:
    """Built once per app (see main.create_app) so state is never shared across app instances."""
    return {
        "send": _RateLimiter(limit=30, window=60),
        "start": _RateLimiter(limit=10, window=3600),
        "translate": _RateLimiter(limit=20, window=60),
        "unlock": _RateLimiter(limit=20, window=300),
    }


def svc(request: Request) -> ChatService:
    return request.app.state.chat_service


def ok(data) -> dict:
    return {"data": data}


# ------------------------------------------------------------------ directory (temporary contract)
@router.get("/available-professionals")
def available_professionals(user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc)):
    """TEMPORARY: until the Support Network module exposes verified providers via /api/v1/providers."""
    return ok(s.available_professionals(db, user))


# ------------------------------------------------------------------ conversations
@router.get("/conversations")
def list_conversations(user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc)):
    return ok(s.list_conversations(db, user))


@router.post("/conversations", status_code=201)
async def start_conversation(
    body: schemas.StartConversation, request: Request,
    user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc),
):
    request.app.state.limiters["start"].check(user.id)
    conv, created = await run_in_threadpool(s.start_conversation, db, user, body.professional_id, body.consent, body.consultation_id)
    if created:
        await request.app.state.hub.publish(conv.professional_id, {"type": "conversation", "conversation_id": conv.id})
    return ok(s.conversation_view(db, conv, user))


@router.get("/conversations/{conv_id}")
def get_conversation(conv_id: str, user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc)):
    return ok(s.conversation_view(db, s.get_conversation(db, user, conv_id), user))


@router.post("/conversations/{conv_id}/respond")
async def respond(
    conv_id: str, body: schemas.Respond, request: Request,
    user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc),
):
    conv = s.get_conversation(db, user, conv_id)
    conv = await run_in_threadpool(s.respond, db, user, conv, body.action)
    await request.app.state.hub.publish(conv.survivor_id, {"type": "conversation", "conversation_id": conv.id})
    return ok(s.conversation_view(db, conv, user))


@router.post("/conversations/{conv_id}/end")
async def end(conv_id: str, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc)):
    conv = s.end(db, user, s.get_conversation(db, user, conv_id))
    await request.app.state.hub.publish(s.counterpart_id(conv, user.id), {"type": "conversation", "conversation_id": conv.id})
    return ok(s.conversation_view(db, conv, user))


@router.post("/conversations/{conv_id}/block")
async def block(conv_id: str, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc)):
    conv = s.block(db, user, s.get_conversation(db, user, conv_id))
    await request.app.state.hub.publish(conv.professional_id, {"type": "conversation_removed", "conversation_id": conv.id})
    return ok(s.conversation_view(db, conv, user))


@router.delete("/conversations/{conv_id}", status_code=200)
async def delete_conversation(conv_id: str, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc)):
    conv = s.get_conversation(db, user, conv_id)
    other = s.counterpart_id(conv, user.id)
    s.delete(db, user, conv)
    await request.app.state.hub.publish(other, {"type": "conversation_removed", "conversation_id": conv_id})
    return ok({"deleted": True})


@router.patch("/conversations/{conv_id}/settings")
def update_settings(
    conv_id: str, body: schemas.ChatSettings,
    user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc),
):
    conv = s.set_disappearing(db, user, s.get_conversation(db, user, conv_id), body.disappearing_seconds)
    return ok(s.conversation_view(db, conv, user))


# ------------------------------------------------------------------ messages
@router.get("/conversations/{conv_id}/messages")
def list_messages(
    conv_id: str, before: str | None = Query(default=None, max_length=64), limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc),
):
    conv = s.get_conversation(db, user, conv_id)
    return ok(s.list_messages(db, user, conv, before, limit))


@router.post("/conversations/{conv_id}/messages", status_code=201)
async def send_message(
    conv_id: str, body: schemas.SendMessage, request: Request,
    user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc),
):
    request.app.state.limiters["send"].check(user.id)
    conv = s.get_conversation(db, user, conv_id)
    view, created, msg = await run_in_threadpool(s.send_message, db, user, conv, body.body, body.client_msg_id)
    if created:
        hub = request.app.state.hub
        for pid in s.participants(conv):
            await hub.publish(pid, {"type": "message", "message": s.message_view(msg, pid, view["body"])})
    return ok(view)


@router.post("/conversations/{conv_id}/read")
async def mark_read(
    conv_id: str, body: schemas.MarkRead, request: Request,
    user: User = Depends(current_user), db: Session = Depends(get_db), s: ChatService = Depends(svc),
):
    conv = s.get_conversation(db, user, conv_id)
    n = s.mark_read(db, user, conv, body.up_to_message_id)
    if n:
        await request.app.state.hub.publish(
            s.counterpart_id(conv, user.id),
            {"type": "read", "conversation_id": conv.id, "up_to_message_id": body.up_to_message_id},
        )
    return ok({"marked": n})


# ------------------------------------------------------------------ websocket
@ws_router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    app = websocket.app
    origin = websocket.headers.get("origin")
    if origin is not None and origin not in app.state.settings.allowed_origins:
        await websocket.close(code=4403)  # blocks cross-site WebSocket hijacking
        return
    token = websocket.cookies.get(COOKIE_NAME)
    found = await run_in_threadpool(user_from_cookie, app, token)
    if found is None:
        await websocket.close(code=4401)
        return
    user, locked = found
    if locked:
        await websocket.close(code=4423)  # session locked by Privacy Mode: no live data
        return
    if not can_use_chat(user):
        await websocket.close(code=4403)
        return
    await websocket.accept()
    hub, service = app.state.hub, app.state.chat_service
    hub.connect(user.id, websocket, hash_token(token) if token else None)
    try:
        while True:
            event = await websocket.receive_json()
            current = await run_in_threadpool(user_from_cookie, app, token, touch=False)
            if current is None or current[1] or not can_use_chat(current[0]):
                code = 4401 if current is None else 4403
                if current and current[1]:
                    code = 4423
                await websocket.close(code=code)
                break
            kind = event.get("type") if isinstance(event, dict) else None
            if kind == "ping":
                await websocket.send_json({"type": "pong"})
            elif kind == "typing":
                conv_id = event.get("conversation_id")
                if not isinstance(conv_id, str):
                    continue
                other = await run_in_threadpool(_typing_target, app, current[0], conv_id, service)
                if other:
                    await hub.publish(other, {"type": "typing", "conversation_id": conv_id})
    except (WebSocketDisconnect, ValueError):
        pass
    finally:
        hub.disconnect(user.id, websocket)


def _typing_target(app, user: User, conv_id: str, service: ChatService) -> str | None:
    db = app.state.session_factory()
    try:
        from sqlalchemy import select

        from app.modules.chat.models import Conversation

        conv = db.scalar(select(Conversation).where(Conversation.id == conv_id))
        if (conv is None or service.participant_role(conv, user) is None
                or not service.consultation_chat_allowed(db, conv) or conv.status != "active"):
            return None
        return service.counterpart_id(conv, user.id)
    finally:
        db.close()
