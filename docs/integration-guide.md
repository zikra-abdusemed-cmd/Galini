# Integration guide

Base URL: `/api/v1`  
Envelope: `{ "data": ... }` on success, `{ "error": { "code", "message", "request_id" } }` on failure.  
Timestamps: ISO 8601 UTC.  
Auth: HttpOnly session cookie `galini_session`. Browser writes require a configured trusted origin when an Origin header is present. Session writes use the matching CSRF cookie/header or the existing custom-header marker.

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
| Evidence | GET | `/evidence/{id}/history` `/evidence/{id}/download` `/evidence/export/manifest` |
| Evidence | POST | `/evidence/export/zip` `/evidence/export/pdf` |
| Evidence | PATCH | `/evidence/{id}/retention` |
| Evidence | DELETE | `/evidence/{id}` |
| Support | GET | `/providers` `/providers/{id}` |
| Support | POST | `/consultation-requests` |
| Safety plan | GET | `/safety-plan` |
| Safety plan | PATCH | `/safety-plan/items/{id}` |
| Safety plan | DELETE | `/safety-plan/progress` |
| Privacy | GET/PATCH | `/privacy/settings` |
| Privacy | PUT/POST | `/privacy/pin` |
| Privacy | POST | `/privacy/pin/remove` `/privacy/lock` `/privacy/unlock` |

Frontend calls these paths on the Next.js origin. `next.config.mjs` rewrites `/api/:path*` to FastAPI.

## Frontend routes

`/`, `/login`, `/register`, `/home`, `/assistant`, `/evidence`, `/support`, `/support/chat`, `/safety-plan`, `/privacy`

## Assumptions

- Use a disposable SQLite database and a generated Fernet key as described in the [local Vault demo runbook](../backend/app/modules/evidence/DEMO.md). Sensitive Vault actions require recent password reauthentication. Locking the session clears that worker's grant.
- Support listings are demonstration data.
- Guidance uses local, deterministic English and draft Amharic phrase matching to select sections from `backend/app/modules/assistant/knowledge/sources.json`. Safety can take priority over a selected scenario. Responses remain in English and use the existing API fields. The sections list varies by relevance, and `content` remains the plain-text response for legacy clients.
