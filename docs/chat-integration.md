# Support Chat: integration note

A Telegram-style, consent-based chat between a person seeking support and a **verified** lawyer, counselor or therapist.
It belongs to **Module C (Support Network)**: it is the "safe way to request a consultation" from the master prompt.

## Run it

```bash
# backend (http://localhost:8000, OpenAPI at /docs)
cd backend && pip install -r requirements.txt && cp ../.env.example ../.env
python -m uvicorn app.main:create_app --factory --reload
python -m pytest                      # 33 tests

# frontend (http://localhost:3000/support/chat)
cd frontend && npm install && npm run dev
npm run typecheck && npm test         # 9 unit tests
```
Open the page in two browsers (or one normal + one private window). Sign in as *Demo Survivor* in one and *Demo Lawyer* in the other.

## How it behaves

1. Survivor picks a **verified** professional → sees exactly what will and will not be shared → ticks consent (also enforced on the server).
2. Request is `pending`. The survivor may send **one** intro message. The professional can accept or decline.
3. `active`: live messaging over WebSocket, typing indicator, read receipts, optimistic send with retry.
4. Either side can end it. Only the survivor can block, delete (permanently erases messages) or set disappearing messages (1h / 24h / 7d).

## Module boundary (per master prompt)
- Chat does **not** read evidence files, assistant conversations or other modules' tables. Nothing is shared unless the user types it.
- It depends on shared code only through `core/auth.py`: `User`, `current_user`, `user_from_cookie`, `require_csrf_header`. Replace that file with the real auth and keep those names.
- `GET /chat/available-professionals` is a **temporary** directory. When Support Network ships `/api/v1/providers`, switch `StartChatDialog` to it and drop this endpoint.

## API (`/api/v1/chat`, envelope `{data}` / `{error:{code,message,request_id}}`)
| Method | Path | Notes |
|---|---|---|
| GET | `/available-professionals` | survivors only, verified only (temporary) |
| GET/POST | `/conversations` | POST `{professional_id, consent}`; `consent:false` → 422 `CONSENT_REQUIRED` |
| GET/DELETE | `/conversations/{id}` | DELETE: survivor only |
| POST | `/conversations/{id}/respond` `/end` `/block` `/read` | |
| PATCH | `/conversations/{id}/settings` | `{disappearing_seconds: null\|3600\|86400\|604800}` |
| GET/POST | `/conversations/{id}/messages` | cursor pagination (`before`), idempotent via `client_msg_id` |
| WS | `/ws` | cookie-authenticated, origin-checked. Server events: `message`, `conversation`, `conversation_removed`, `read`, `typing`, `pong`. Client sends `ping`, `typing`. |

Non-participants always get **404** (existence is not revealed) and the attempt is audited.

## Security and privacy decisions
- Message bodies: AES-256-GCM, bound to `(conversation_id, message_id)` so rows cannot be swapped. Key from `GALINI_CHAT_KEY` (required in production).
- No message text in list views, page titles, notifications, URLs, logs, audit `meta` or error bodies. (Tests assert this.)
- Hash-chained audit log: `chat.conversation.*`, `access.denied`. No content.
- CSRF header on state changes, narrow CORS, WebSocket origin check, strict Pydantic (`extra="forbid"`), rate limits (30 msgs/min, 10 new requests/hour per user).
- No third-party fonts, analytics or scripts.

## Known limitations (please read before demoing)
- **Not end-to-end encrypted.** Encrypted at rest with a server-held key; the UI says so. It is not legal privilege either.
- Demo sign-in (`GALINI_DEMO_AUTH=1`) is a stand-in and must be off in production. "Verified" is a flag on the demo user, not real credential verification (Module C's job).
- WebSocket hub and rate limiters are **in-process**: one worker only. Use Redis for more.
- `create_all` instead of migrations; tested on SQLite only, not yet on PostgreSQL. On Postgres, serialize audit appends.
- Deleting removes rows from the database; it does not cover backups or copies others made. Disappearing messages are purged every 60s and on read, and hidden client-side immediately.
- A declined or blocked professional can be re-requested (rate limited). Quick exit is a placeholder for Module D.
- No attachments, push or email notifications (deliberate: they could leak content). Not yet tested with a screen reader.
