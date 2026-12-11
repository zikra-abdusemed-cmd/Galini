# Modules D and E, Amharic/English UI, and AI translation

Companion to `chat-integration.md`. Everything here is implemented and tested, with the limits listed at the end.

## Run
```bash
cd backend && pip install -r requirements.txt && python -m pytest        # 88 tests
cd frontend && npm install && npm run typecheck && npm test               # 14 unit tests
# optional AI translation: see docs/ai-chat-translation.md. Google Cloud NMT is preferred (GOOGLE_CLOUD_TRANSLATION_ENABLED=1 + project id); without any provider the Translate buttons are hidden.
```
Pages (all inside one shared shell): `/support/chat`, `/safety-plan`, `/privacy`.

## Shared changes (please review: they touch the shared layer)
- `core/auth.py`: `AuthSession.locked`; `current_user` now answers **423 SESSION_LOCKED** for a locked session. `principal_allow_locked` exists only for `/auth/me`, lock and unlock. `user_from_cookie` now returns `(user, locked)`. Existing DBs need the new column (`create_all` will not add it; recreate the dev DB).
- `chat/hub.py`: sockets are tracked per login session so locking closes only that session's live connection (close code 4423).
- CORS now allows `PUT`. A regression test checks the preflight for every method the frontend uses.
- Frontend: one `AuthProvider`, `LanguageProvider`, and `AppShell` (route group `app/(protected)`). Locking **unmounts** protected pages so their data leaves browser memory.

## Module D: Emergency Privacy Mode (`/api/v1/privacy`)
- PIN 4 to 8 digits, hashed with scrypt and a per-user salt. 5 wrong attempts means a 5-minute lockout (even the right PIN is refused). Changing or removing needs the current PIN.
- **Lock** is enforced by the server for that one session (every private API returns 423; WebSocket refused). It is refused when no PIN exists, so nobody is locked out with no way back. **Recovery: sign out and sign in again** (stated on the lock screen).
- Auto-lock after 1/5/15 minutes idle (the browser decides when; the server enforces the lock).
- Quick exit: button or Escape x3. Locks the session if a PIN exists, then opens a neutral site chosen from a fixed list (no free-form URL).
- The privacy page lists what these tools cannot do: no history erasure, no spyware detection, a PIN does not stop someone with the account password.

## Module E: Safety Plan (`/api/v1/safety-plan`)
- 15 steps in 5 groups, each with "why this may help" and, where relevant, a "be careful: this may be noticed" warning. Every step is optional; "does not apply" removes it from the total.
- Stores only `(user, step, status)`. No notes or free text can be stored. Reset deletes it all. Links point only at pages that exist.

## Amharic / English
- Switcher on every screen, saved in the browser, sets `<html lang>`. All UI text, errors (by stable error code), dates and the safety plan content exist in both languages. A test fails if any key is missing, empty, uses different `{placeholders}`, or is not in Ge'ez script.
- The Ethiopic font is bundled with the app (no third-party font requests).

## AI translation (opt-in)
- **Per message:** "Translate" under a message translates it into the user's preferred language (the translation-settings choice, or the interface language). **Draft:** "Draft → …" buttons put a translation in the box for you to read and edit. Drafts are **never sent automatically**, and the original can be restored. Chat menu → *Translation settings* also offers opt-in automatic translation of new incoming messages (English, Amharic, Afaan Oromo, Tigrinya). Details: `docs/ai-chat-translation.md`.
- **Consent first:** the first use shows a disclosure (what is sent, that a third party processes it, that Galini does not save translations, that it can be wrong). The server refuses without recorded consent (403) and it can be withdrawn on the privacy page.
- Only the chosen text is sent: no names or ids. Rate limited to 20/min. Text already in Amharic script is not sent out. The model is told the text is data, not instructions, and a smuggled `</text>` is stripped. Failures return a generic error that never echoes the text.
- Preferred provider: Google Cloud Translation NMT (`GOOGLE_CLOUD_TRANSLATION_ENABLED=1`, `GOOGLE_CLOUD_PROJECT_ID`). When it is not configured, the pre-existing Gemini (`GEMINI_API_KEY`) or Anthropic (`ANTHROPIC_API_KEY`, `GALINI_TRANSLATE_MODEL`) translators remain as fallback.

## Known limitations (read before demoing)
- **The live LLM call has not been run.** No API key was available here. The request shape, headers, parsing and error handling are tested against a mock HTTP server, and the full UI flow against a fake translator. Set a key and try a few Amharic messages yourself before relying on quality. Amharic machine translation can be wrong, especially for legal terms.
- **Amharic UI text is an AI draft and needs review by a native speaker**, ideally someone with GBV-support experience. This includes the safety plan content.
- Auto-lock timing runs in the browser; closing the tab does not lock the server session (it expires by the normal idle timeout).
- A PIN is a screen lock, not strong authentication: 4 digits is guessable by someone with unlimited device access, which is why attempts are limited and the page says so.
- Translation consent is per account, not per conversation. Chat translation targets English, Amharic, Afaan Oromo, and Tigrinya. Automatic-translation preferences are currently stored in memory only (they reset on restart) pending a profile/settings table — see `docs/ai-chat-translation.md`. Phases 3B and 3C supply Afaan Oromoo and Tigrinya interface and curated content drafts. Missing curated translations use labeled English fallback. See the [locale contract](integration-guide.md#locale-contract-phase-3) for coverage and review requirements.
- Not tested with a screen reader or on PostgreSQL.
