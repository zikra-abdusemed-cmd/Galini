# Security and privacy

## Authentication

- Passwords and PINs are stored as PBKDF2-HMAC-SHA256 hashes, never plaintext.
- Sessions live in the database; the cookie holds a random token. The database stores only the SHA-256 of that token.
- Cookies: `HttpOnly` session, readable CSRF cookie, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true`.
- Idle sessions expire after `SESSION_IDLE_MINUTES` (default 20). The app shell also locks the session after that idle period.
- Evidence export and deletion require a successful password re-authentication within five minutes.

## Evidence

- Uploads are type- and size-limited, stored outside the public web root, encrypted with Fernet, and hashed with SHA-256 **before** encryption.
- Original bytes are not rewritten. Previews are not generated in this MVP.
- Deletion removes the encrypted file and the metadata row.
- Audit events record create/verify/export/delete without file contents.

## Assistant

- Responses are assembled from a curated JSON knowledge base.
- The model does not call an external LLM, so user text is not sent to a third-party AI provider.
- Prompt-injection style input is ignored for retrieval and still returns the legal-limits document.
- No intimate-image upload on assistant routes.

## Honest limitations

Quick exit and session lock reduce on-screen exposure only. They do not erase browser history, OS logs, DNS, or monitoring software. Hash matches are integrity checks, not legal proof.
# Email verification and private text storage

New password accounts remain unverified until a 30-minute, single-use email link is submitted to `POST /api/v1/auth/verify-email`. Tokens are random bearer values; only SHA-256 token hashes are stored. Registration and `POST /api/v1/auth/resend-verification` limit each IP to three verification-email requests per 15 minutes. Resend also returns the same generic response for unknown and unverified addresses and applies a two-minute per-account cooldown. Production should also apply a shared rate limit at the ingress because the in-process IP limiter is not coordinated across workers.

SMTP uses the existing `GALINI_SMTP_*` settings and `GALINI_PUBLIC_URL`; configure a verified sender, authenticated SMTP, STARTTLS, and the exact frontend origin. The frontend route is `/verify-email`. The link is consumed by a POST so opening it does not verify the address. No provider-native auth service is used; Galini's shared server session auth remains the sole auth system. Public guest guidance, provider browse/detail, and emergency contacts require no account. Private account routes reject unverified users.

Consultation text and assistant user/response content use AES-256-GCM with a fresh 96-bit random nonce and row-bound associated data, using the existing `GALINI_CHAT_KEY` (32 random bytes, base64url). Chat message bodies already use the same AEAD primitive. The key remains backend-only and separate from database content. Evidence files and evidence metadata continue to use the separate `EVIDENCE_ENCRYPTION_KEY` Fernet format. Never rotate either key without a planned re-encryption and backup procedure.

On startup, legacy assistant text and consultation messages are migrated transactionally into encrypted payloads while preserving row IDs. Keep a secured database backup and the prior `GALINI_CHAT_KEY` before upgrading; a missing or wrong key makes encrypted text unavailable. Old database pages, WAL files and backups may retain plaintext. Safety-plan records contain checklist states only. Conversation titles and assistant source references are not treated as private message bodies and should not contain survivor details.

## Support and emergency directory verification

Provider records include source and publication dates, source-review method, direct-verification date, review due date, contact-specific verification status, and eligibility. The directory has source-backed entries for EWLA, AWSAD, UNHCR Ethiopia's Addis Ababa GBV information, the Menelik II and Gandhi Memorial One-Stop Centres, and Setaweet. Published material supports the existence or stated service scope of these entries, but no organization was contacted directly; therefore none is marked `DIRECTLY_VERIFIED`. Unconfirmed contact details are withheld from public API responses. EWLA's 7711 hotline is historical and pending current confirmation. Setaweet announced its 6388 Alegnta hotline discontinued in February 2025, so that number is shown as inactive and is not a call link.

Emergency records list national 911 according to the [ITU E.129 directory](https://www.itu.int/net/itu-t/inrdb/e129_important_numbers.aspx?country=69&pg_size=50) and [UK FCDO Ethiopia advice](https://www.gov.uk/foreign-travel-advice/ethiopia/getting-help), plus Addis Ababa Police 991 and ambulance 907 according to the [Addis Ababa Police Commission](https://addispolice.gov.et/emergency) and other published sources. 7711 is shown as historical/pending and 6388 as inactive; neither has a dial link. ITU also lists 929 but the Addis Police page describes it as number-change information, so it is excluded pending clarification. No emergency number was directly called. Published-source review does not guarantee reachability, response, coverage, or hours.

Authenticated provider administration uses `GET /api/v1/admin/providers`, `GET /api/v1/admin/providers/review-due`, `POST /api/v1/admin/providers`, and `PATCH /api/v1/admin/providers/{id}`. These require a trusted `admin` role provisioned operationally; create/update actions append audit events. No self-service admin UI or automatic review scheduler is included. Configure a secure administrator provisioning and review process before relying on these endpoints.

Consultation requests require explicit user consent and are encrypted in Galini storage. They are not sent to any provider. The UI identifies the selected recipient, the fields stored, and direct-contact alternatives. Evidence, guidance history and safety plans are never attached or transmitted. No provider admin editing or actual referral delivery endpoint is implemented.
