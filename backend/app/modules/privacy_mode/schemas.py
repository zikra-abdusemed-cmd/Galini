from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

PIN = Field(pattern=r"^\d{4,8}$", min_length=4, max_length=8)


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SetPin(_Strict):
    pin: str = PIN
    current_pin: str | None = Field(default=None, pattern=r"^\d{4,8}$")


class PinOnly(_Strict):
    pin: str = PIN


class PatchSettings(_Strict):
    idle_lock_minutes: int | None = None
