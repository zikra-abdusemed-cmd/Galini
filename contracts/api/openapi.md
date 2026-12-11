# OpenAPI

When the API is running, interactive docs are at:

`http://127.0.0.1:8000/api/v1/docs`

Machine-readable schema:

`http://127.0.0.1:8000/api/v1/openapi.json`

Public guest endpoints:

- `POST /api/v1/assistant/guidance` returns reviewed, scenario-based guidance without saving the submitted text.
- `GET /api/v1/providers` and `GET /api/v1/providers/{id}` return public directory fields, including verification source and status.
- `GET /api/v1/emergency-contacts` returns published contact details with source and verification date; pending and inactive numbers have no call link.
- Registration and sign-in do not require email verification. `/forgot-password` and `/reset-password` remain available for account recovery.

Administrator support endpoints (authenticated `admin` role and CSRF header):

- `GET /api/v1/admin/providers` lists records, including pending contact details for review.
- `GET /api/v1/admin/providers/review-due` lists records due for review.
- `POST /api/v1/admin/providers` and `PATCH /api/v1/admin/providers/{id}` add/update source and verification metadata; changes are audited.

Public provider responses withhold contacts whose contact-specific verification is pending. `SOURCE_CHECKED` means a cited source was reviewed; it does not mean the organization or phone was contacted. No provider is currently marked `DIRECTLY_VERIFIED`.

Authenticated assistant message and consultation text fields are encrypted by the application using AES-256-GCM and the backend-only `GALINI_CHAT_KEY`. Consultation requests are stored in Galini only; no provider delivery endpoint is available.
