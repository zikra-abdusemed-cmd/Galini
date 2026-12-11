"""Chat business logic. No HTTP/WebSocket concerns here; routers call into this class.

Safety rules encoded here:
- A survivor can only open a conversation with a VERIFIED professional, and only with explicit consent.
- Survivors control deletion; professionals can decline/end but cannot delete the survivor's copy.
- Non-participants always get 404 (existence is not revealed) and the attempt is audited.
- Message bodies are AES-GCM encrypted, bound to (conversation, message) ids; never logged or audited.
"""
from __future__ import annotations

from datetime import timedelta

from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.orm import Session

from app.core.auth import User, require_chat_user
from app.core.database import iso, utcnow
from app.core.roles import PRO_ROLES, account_verified, is_verified_professional
from app.core.security import DecryptionError, MessageCipher, new_id
from app.modules.chat.models import Conversation, Message
from app.modules.support.consultation_models import Consultation, ConsultationProfile
from app.shared import audit
from app.shared.errors import AppError

MAX_PENDING_MESSAGES = 1  # survivor's intro before the professional accepts
MAX_PENDING_CONVERSATIONS = 5  # anti-spam: open requests per survivor
ALLOWED_DISAPPEARING = {None, 3600, 86400, 604800}  # off, 1h, 24h, 7d
PAGE_MAX = 100
# Consultation statuses where survivor-professional chat may stay open. Anything else
# (submitted, declined, completed, cancelled, reassignment_required, withdrawn consent)
# immediately revokes chat access for both participants.
CHAT_CONSULTATION_STATUSES = ("assigned", "accepted", "in_progress")


class ChatService:
    def __init__(self, cipher: MessageCipher, *, demo_auth: bool) -> None:
        self.cipher = cipher
        self.demo_auth = demo_auth

    # ------------------------------------------------------------ helpers
    def participant_role(self, conv: Conversation, user: User) -> str | None:
        if user.id == conv.survivor_id and user.role == "survivor":
            return "survivor"
        if user.id == conv.professional_id and conv.status != "blocked" and self._professional_available(user):
            return "professional"
        return None

    def _professional_available(self, user: User) -> bool:
        return is_verified_professional(user) and (self.demo_auth or not user.is_demo)

    @staticmethod
    def counterpart_id(conv: Conversation, user_id: str) -> str:
        return conv.professional_id if user_id == conv.survivor_id else conv.survivor_id

    def participants(self, conv: Conversation) -> list[str]:
        return [conv.survivor_id, conv.professional_id]

    def consultation_chat_allowed(self, db: Session, conv: Conversation) -> bool:
        """A consultation-linked conversation stays usable only while the consultation still
        assigns this professional, consent is granted, the case is chat-eligible, and the
        professional's consultation profile is active. Checked on every access so reassignment,
        withdrawal, completion or deactivation revokes access immediately."""
        if conv.consultation_id is None:
            return True
        row = db.get(Consultation, conv.consultation_id)
        if row is None or row.survivor_id != conv.survivor_id or row.professional_id != conv.professional_id:
            return False
        if not row.consent_granted or row.status not in CHAT_CONSULTATION_STATUSES:
            return False
        profile = db.get(ConsultationProfile, conv.professional_id)
        return bool(profile and profile.active)

    def get_conversation(self, db: Session, user: User, conv_id: str) -> Conversation:
        conv = db.scalar(select(Conversation).where(Conversation.id == conv_id))
        denied = conv is not None and (
            self.participant_role(conv, user) is None or not self.consultation_chat_allowed(db, conv)
        )
        if conv is None or denied:
            if conv is not None:
                audit.record(db, user.id, "access.denied", conv.id, {"area": "chat"})
                db.commit()
            raise AppError(404, "NOT_FOUND", "Conversation not found.")
        return conv

    def purge_expired(self, db: Session) -> int:
        res = db.execute(delete(Message).where(Message.expires_at.is_not(None), Message.expires_at <= utcnow()))
        db.commit()
        return res.rowcount or 0

    def message_view(self, msg: Message, viewer_id: str, body: str) -> dict:
        return {
            "id": msg.id,
            "conversation_id": msg.conversation_id,
            "from_me": msg.sender_id == viewer_id,
            "body": body,
            "created_at": iso(msg.created_at),
            "expires_at": iso(msg.expires_at),
            "read": msg.read_at is not None,
        }

    def _decrypt(self, msg: Message) -> str:
        try:
            return self.cipher.decrypt(msg.ciphertext, f"{msg.conversation_id}:{msg.id}")
        except DecryptionError:
            return "[This message can no longer be read.]"

    def conversation_view(self, db: Session, conv: Conversation, viewer: User) -> dict:
        other = db.get(User, self.counterpart_id(conv, viewer.id))
        unread = db.scalar(
            select(func.count()).select_from(Message).where(
                Message.conversation_id == conv.id,
                Message.sender_id != viewer.id,
                Message.read_at.is_(None),
            )
        ) or 0
        # Deliberately NO message preview: nothing sensitive in list views, notifications or titles.
        return {
            "id": conv.id,
            "consultation_id": conv.consultation_id,
            "my_role": self.participant_role(conv, viewer),
            "counterpart": {
                "alias": other.alias if other else "Unknown",
                "role": other.role if other else "unknown",
                "verified": bool(other and account_verified(other)),
                "is_demo": bool(other and other.is_demo),
            },
            "status": conv.status,
            "unread_count": unread,
            "disappearing_seconds": conv.disappearing_seconds,
            "created_at": iso(conv.created_at),
            "last_activity_at": iso(conv.updated_at),
        }

    # ------------------------------------------------------------ directory (temporary contract)
    def available_professionals(self, db: Session, user: User) -> list[dict]:
        if user.role != "survivor":
            raise AppError(403, "FORBIDDEN", "Only people seeking support can browse professionals here.")
        query = select(User).where(User.role.in_(PRO_ROLES), User.verified_professional_role == User.role)
        if not self.demo_auth:
            query = query.where(User.is_demo.is_(False))
        pros = db.scalars(query.order_by(User.role, User.alias)).all()
        return [
            {"id": p.id, "alias": p.alias, "role": p.role, "languages": p.languages, "is_demo": p.is_demo, "verified": True}
            for p in pros
        ]

    # ------------------------------------------------------------ conversations
    def list_conversations(self, db: Session, user: User) -> list[dict]:
        require_chat_user(user)
        self.purge_expired(db)
        convs = db.scalars(
            select(Conversation)
            .where(or_(Conversation.survivor_id == user.id, Conversation.professional_id == user.id))
            .order_by(Conversation.updated_at.desc())
        ).all()
        return [
            self.conversation_view(db, c, user)
            for c in convs
            if self.participant_role(c, user) is not None and self.consultation_chat_allowed(db, c)
        ]

    def start_conversation(
        self, db: Session, user: User, professional_id: str, consent: bool, consultation_id: str | None = None
    ) -> tuple[Conversation, bool]:
        if user.role != "survivor":
            raise AppError(403, "FORBIDDEN", "Only people seeking support can start a conversation.")
        if not consent:
            raise AppError(422, "CONSENT_REQUIRED", "Please confirm you understand what will be shared before continuing.")
        pro = db.get(User, professional_id)
        if pro is None or not self._professional_available(pro):
            raise AppError(404, "NOT_FOUND", "This professional is not available.")
        if consultation_id is not None:
            case = db.get(Consultation, consultation_id)
            if case is None or case.survivor_id != user.id:
                raise AppError(404, "NOT_FOUND", "Consultation not found.")
            if case.professional_id != pro.id or not case.consent_granted or case.status not in CHAT_CONSULTATION_STATUSES:
                raise AppError(409, "CONSULTATION_UNAVAILABLE", "Chat is available once this consultation is assigned with consent.")
        existing = db.scalar(
            select(Conversation).where(
                Conversation.survivor_id == user.id,
                Conversation.professional_id == pro.id,
                Conversation.status.in_(("pending", "active")),
            )
        )
        if existing is not None:
            if consultation_id is not None and existing.consultation_id is None:
                existing.consultation_id = consultation_id
                existing.updated_at = utcnow()
                db.commit()
            return existing, False
        open_requests = db.scalar(
            select(func.count()).select_from(Conversation).where(
                Conversation.survivor_id == user.id, Conversation.status == "pending"
            )
        ) or 0
        if open_requests >= MAX_PENDING_CONVERSATIONS:
            raise AppError(429, "TOO_MANY_REQUESTS", "You have several requests waiting. Please wait for a reply first.")
        now = utcnow()
        conv = Conversation(
            id=new_id("cnv"), survivor_id=user.id, professional_id=pro.id,
            consultation_id=consultation_id,
            status="pending", consent_at=now, created_at=now, updated_at=now,
        )
        db.add(conv)
        audit.record(db, user.id, "chat.conversation.start", conv.id)
        db.commit()
        return conv, True

    def respond(self, db: Session, user: User, conv: Conversation, action: str) -> Conversation:
        if self.participant_role(conv, user) != "professional":
            raise AppError(403, "FORBIDDEN", "Only the professional can respond to a request.")
        if conv.status != "pending":
            raise AppError(409, "INVALID_STATE", "This request has already been answered.")
        conv.status = "active" if action == "accept" else "declined"
        conv.updated_at = utcnow()
        if action == "decline":
            conv.ended_at = conv.updated_at
        audit.record(db, user.id, f"chat.conversation.{action}", conv.id)
        db.commit()
        return conv

    def end(self, db: Session, user: User, conv: Conversation) -> Conversation:
        if conv.status in ("ended", "declined", "blocked"):
            return conv
        conv.status = "ended"
        conv.ended_at = conv.updated_at = utcnow()
        audit.record(db, user.id, "chat.conversation.end", conv.id)
        db.commit()
        return conv

    def block(self, db: Session, user: User, conv: Conversation) -> Conversation:
        if self.participant_role(conv, user) != "survivor":
            raise AppError(403, "FORBIDDEN", "Only the person seeking support can block a professional.")
        conv.status = "blocked"
        conv.ended_at = conv.updated_at = utcnow()
        audit.record(db, user.id, "chat.conversation.block", conv.id)
        db.commit()
        return conv

    def delete(self, db: Session, user: User, conv: Conversation) -> None:
        """Survivor-controlled erasure of the conversation and all its messages from Galini storage."""
        if self.participant_role(conv, user) != "survivor":
            raise AppError(403, "FORBIDDEN", "Only the person seeking support can delete a conversation.")
        db.execute(delete(Message).where(Message.conversation_id == conv.id))
        db.delete(conv)
        audit.record(db, user.id, "chat.conversation.delete", conv.id)
        db.commit()

    def set_disappearing(self, db: Session, user: User, conv: Conversation, seconds: int | None) -> Conversation:
        if self.participant_role(conv, user) != "survivor":
            raise AppError(403, "FORBIDDEN", "Only the person seeking support can change this setting.")
        if seconds not in ALLOWED_DISAPPEARING:
            raise AppError(422, "VALIDATION_ERROR", "Please choose one of the available timer options.")
        conv.disappearing_seconds = seconds
        conv.updated_at = utcnow()
        audit.record(db, user.id, "chat.conversation.timer", conv.id, {"seconds": seconds})
        db.commit()
        return conv

    # ------------------------------------------------------------ messages
    def send_message(
        self, db: Session, user: User, conv: Conversation, body: str, client_msg_id: str | None
    ) -> tuple[dict, bool, Message]:
        role = self.participant_role(conv, user)
        text = body.strip()
        if not text:
            raise AppError(422, "VALIDATION_ERROR", "Please review the submitted information.")
        if role == "survivor" and conv.status in ("pending", "active"):
            professional = db.get(User, conv.professional_id)
            if professional is None or not self._professional_available(professional):
                raise AppError(409, "PROFESSIONAL_UNAVAILABLE", "This professional is no longer available.")
        if conv.status == "pending":
            if role == "professional":
                raise AppError(409, "CONVERSATION_PENDING", "Accept the request before replying.")
            sent = db.scalar(
                select(func.count()).select_from(Message).where(
                    Message.conversation_id == conv.id, Message.sender_id == user.id
                )
            ) or 0
            if sent >= MAX_PENDING_MESSAGES:
                raise AppError(409, "AWAITING_REPLY", "Your first message has been sent. Please wait for a reply.")
        elif conv.status != "active":
            raise AppError(409, "CONVERSATION_CLOSED", "This conversation is closed.")

        if client_msg_id:
            dup = db.scalar(
                select(Message).where(
                    Message.conversation_id == conv.id,
                    Message.sender_id == user.id,
                    Message.client_msg_id == client_msg_id,
                )
            )
            if dup is not None:  # idempotent retry
                return self.message_view(dup, user.id, self._decrypt(dup)), False, dup

        now = utcnow()
        mid = new_id("msg")
        msg = Message(
            id=mid, conversation_id=conv.id, sender_id=user.id, client_msg_id=client_msg_id,
            ciphertext=self.cipher.encrypt(text, f"{conv.id}:{mid}"),
            created_at=now,
            expires_at=now + timedelta(seconds=conv.disappearing_seconds) if conv.disappearing_seconds else None,
        )
        db.add(msg)
        conv.updated_at = now
        db.commit()
        return self.message_view(msg, user.id, text), True, msg

    def list_messages(self, db: Session, user: User, conv: Conversation, before_id: str | None, limit: int) -> dict:
        self.purge_expired(db)
        limit = max(1, min(limit, PAGE_MAX))
        q = select(Message).where(Message.conversation_id == conv.id)
        if before_id:
            cursor = db.scalar(
                select(Message.seq).where(Message.id == before_id, Message.conversation_id == conv.id)
            )
            if cursor is None:
                raise AppError(422, "VALIDATION_ERROR", "Please review the submitted information.")
            q = q.where(Message.seq < cursor)
        rows = db.scalars(q.order_by(Message.seq.desc()).limit(limit + 1)).all()
        has_more = len(rows) > limit
        rows = list(reversed(rows[:limit]))
        return {
            "messages": [self.message_view(m, user.id, self._decrypt(m)) for m in rows],
            "has_more": has_more,
        }

    def get_message_text(self, db: Session, conv: Conversation, message_id: str) -> str:
        """Plaintext of one message in a conversation the caller already proved membership of."""
        msg = db.scalar(select(Message).where(Message.id == message_id, Message.conversation_id == conv.id))
        if msg is None:
            raise AppError(404, "NOT_FOUND", "Message not found.")
        return self._decrypt(msg)

    def mark_read(self, db: Session, user: User, conv: Conversation, up_to_id: str) -> int:
        target = db.scalar(select(Message.seq).where(Message.id == up_to_id, Message.conversation_id == conv.id))
        if target is None:
            raise AppError(422, "VALIDATION_ERROR", "Please review the submitted information.")
        res = db.execute(
            Message.__table__.update()
            .where(
                and_(
                    Message.conversation_id == conv.id,
                    Message.sender_id != user.id,
                    Message.read_at.is_(None),
                    Message.seq <= target,
                )
            )
            .values(read_at=utcnow())
        )
        db.commit()
        return res.rowcount or 0
