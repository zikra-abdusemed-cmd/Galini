"""Account roles and the capabilities used by the support workflows."""
from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.core.auth import User

PRO_ROLES = ("lawyer", "psychologist", "counselor", "therapist")


def is_verified_professional(user: User) -> bool:
    return user.role in PRO_ROLES and user.verified_professional_role == user.role


def can_use_chat(user: User) -> bool:
    return user.role == "survivor" or is_verified_professional(user)


def account_verified(user: User) -> bool:
    if user.role in PRO_ROLES:
        return is_verified_professional(user)
    return user.verified

