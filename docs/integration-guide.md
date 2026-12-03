# Integration guide

Base URL: `/api/v1`  
Envelope: `{ "data": ... }` on success, `{ "error": { "code", "message", "request_id" } }` on failure.  
Timestamps: ISO 8601 UTC.  
Auth: HttpOnly session cookie `galini_session`. State-changing requests must send `X-CSRF-Token` matching cookie `galini_csrf`.

## Endpoints

| Module | Method | Path |
| --- | --- | --- |
| Auth | POST | `/auth/register` `/auth/login` `/auth/logout` `/auth/reauthenticate` |
| Auth | GET | `/auth/me` |
| Assistant | GET | `/assistant/scenarios` |
| Assistant | POST | `/assistant/sessions` |
| Assistant | GET | `/assistant/sessions` `/assistant/sessions/{id}` |
| Assistant | POST | `/assistant/sessions/{id}/messages` |
| Evidence | GET/POST | `/evidence` |
| Evidence | GET | `/evidence/{id}` |
| Evidence | POST | `/evidence/{id}/verify` |
| Evidence | GET | `/evidence/export/manifest` |
| Evidence | DELETE | `/evidence/{id}` |
| Support | GET | `/providers` `/providers/{id}` |
| Support | POST | `/consultation-requests` |
| Safety plan | GET | `/safety-plan` |
| Safety plan | PATCH | `/safety-plan/items/{id}` |
| Safety plan | DELETE | `/safety-plan/progress` |
| Privacy | GET | `/privacy/status` |
| Privacy | POST | `/privacy/pin` `/privacy/lock` `/privacy/unlock` |

Frontend calls these paths on the Next.js origin. `next.config.ts` rewrites `/api/:path*` to FastAPI.

## Frontend routes

`/`, `/login`, `/register`, `/home`, `/assistant`, `/evidence`, `/support`, `/safety-plan`, `/privacy`

## Assumptions

- Local demo uses SQLite and a generated Fernet key in `backend/data/.evidence_key` if `EVIDENCE_ENCRYPTION_KEY` is empty.
- Support listings are demonstration data.
- Assistant retrieval is keyword matching against `backend/app/modules/assistant/knowledge/sources.json` (no third-party LLM).
