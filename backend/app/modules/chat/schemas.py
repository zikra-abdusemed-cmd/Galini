from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")  # blocks mass assignment


class StartConversation(_Strict):
    professional_id: str = Field(min_length=1, max_length=64)
    consent: bool
    consultation_id: str | None = Field(default=None, min_length=1, max_length=64)


class SendMessage(_Strict):
    body: str = Field(min_length=1, max_length=4000)
    client_msg_id: str | None = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")


class Respond(_Strict):
    action: Literal["accept", "decline"]


class ChatSettings(_Strict):
    disappearing_seconds: int | None = None


class MarkRead(_Strict):
    up_to_message_id: str = Field(min_length=1, max_length=64)
