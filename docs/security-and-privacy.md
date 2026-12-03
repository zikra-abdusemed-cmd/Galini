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
