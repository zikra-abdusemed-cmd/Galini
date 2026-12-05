"""In-process WebSocket fan-out keyed by user id. Single-process MVP.

Scaling note: for multiple workers, replace with Redis pub/sub behind the same interface.
Events carry message bodies only to the two participants of a conversation, never anywhere else.
"""
from __future__ import annotations

from collections import defaultdict
from collections.abc import Awaitable, Callable

from fastapi import WebSocket


class Hub:
    def __init__(self, session_close_code: Callable[[str], Awaitable[int | None]]) -> None:
        self._conns: dict[str, set[WebSocket]] = defaultdict(set)
        self._session_of: dict[WebSocket, tuple[str, str]] = {}
        self._session_close_code = session_close_code

    def connect(self, user_id: str, ws: WebSocket, session_key: str) -> None:
        self._conns[user_id].add(ws)
        self._session_of[ws] = (user_id, session_key)

    def disconnect(self, user_id: str, ws: WebSocket) -> None:
        self._conns[user_id].discard(ws)
        self._session_of.pop(ws, None)
        if not self._conns[user_id]:
            self._conns.pop(user_id, None)

    async def close_session(self, session_key: str, code: int) -> None:
        """Detach sockets before sending close frames."""
        for ws, (user_id, key) in list(self._session_of.items()):
            if key == session_key:
                await self._close(user_id, ws, code)

    async def _close(self, user_id: str, ws: WebSocket, code: int) -> None:
        self.disconnect(user_id, ws)
        try:
            await ws.close(code=code)
        except Exception:
            pass

    async def is_current(self, ws: WebSocket) -> bool:
        connection = self._session_of.get(ws)
        if connection is None:
            return False
        user_id, session_key = connection
        try:
            close_code = await self._session_close_code(session_key)
        except Exception:
            # A database failure must never allow an unchecked delivery.
            close_code = 1011
        if self._session_of.get(ws) != connection:
            return False
        if close_code is not None:
            await self._close(user_id, ws, close_code)
            return False
        return True

    async def publish(self, user_id: str, event: dict) -> None:
        for ws in list(self._conns.get(user_id, ())):
            if not await self.is_current(ws):
                continue
            try:
                await ws.send_json(event)
            except Exception:  # dead socket; the receive loop will clean it up
                self.disconnect(user_id, ws)
