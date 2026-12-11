"""In-process WebSocket fan-out keyed by user id. Single-process MVP.

Scaling note: for multiple workers, replace with Redis pub/sub behind the same interface.
Events carry message bodies only to the two participants of a conversation, never anywhere else.
"""
from __future__ import annotations

from collections import defaultdict

from fastapi import WebSocket
from fastapi.concurrency import run_in_threadpool

from app.core.auth import COOKIE_NAME, user_from_cookie
from app.core.roles import can_use_chat
from app.modules.chat.models import Conversation


def _can_receive(ws: WebSocket, user_id: str, event: dict) -> bool:
    app = ws.app
    found = user_from_cookie(app, ws.cookies.get(COOKIE_NAME), touch=False)
    if found is None:
        return False
    user, locked = found
    if locked or user.id != user_id or not can_use_chat(user):
        return False
    if event["type"] == "conversation_removed":
        # The authorized block/delete handler already selected the former participant.
        return True
    conv_id = event["message"]["conversation_id"] if event["type"] == "message" else event["conversation_id"]
    with app.state.session_factory() as db:
        conv = db.get(Conversation, conv_id)
        return conv is not None and app.state.chat_service.participant_role(conv, user) is not None


class Hub:
    def __init__(self) -> None:
        self._conns: dict[str, set[WebSocket]] = defaultdict(set)
        self._session_of: dict[WebSocket, str] = {}

    def connect(self, user_id: str, ws: WebSocket, session_key: str | None = None) -> None:
        self._conns[user_id].add(ws)
        if session_key:
            self._session_of[ws] = session_key

    def disconnect(self, user_id: str, ws: WebSocket) -> None:
        self._conns[user_id].discard(ws)
        self._session_of.pop(ws, None)
        if not self._conns[user_id]:
            self._conns.pop(user_id, None)

    async def close_session(self, session_key: str, code: int) -> None:
        """Close only the sockets opened by one login session (used when that session is locked)."""
        for ws, key in list(self._session_of.items()):
            if key == session_key:
                try:
                    await ws.close(code=code)
                except Exception:
                    pass

    async def publish(self, user_id: str, event: dict) -> None:
        for ws in list(self._conns.get(user_id, ())):
            if not await run_in_threadpool(_can_receive, ws, user_id, event):
                continue
            try:
                await ws.send_json(event)
            except Exception:  # dead socket; the receive loop will clean it up
                self.disconnect(user_id, ws)
