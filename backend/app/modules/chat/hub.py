"""In-process WebSocket fan-out keyed by user id. Single-process MVP.

Scaling note: for multiple workers, replace with Redis pub/sub behind the same interface.
Events carry message bodies only to the two participants of a conversation, never anywhere else.
"""
from __future__ import annotations

from collections import defaultdict

from fastapi import WebSocket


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
            try:
                await ws.send_json(event)
            except Exception:  # dead socket; the receive loop will clean it up
                self.disconnect(user_id, ws)
