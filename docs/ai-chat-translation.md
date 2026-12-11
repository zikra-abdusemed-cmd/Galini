# Galini AI Chat Translator

Opt-in machine translation inside the existing chat (`/support/chat`). It is an
extension of `frontend/features/chat`, not a separate app: the same message list,
composer, consent dialog, and design system are reused.

## What it does

- **On-demand translation** — every non-local message has a **Translate** action.
  The result appears inside the bubble under the untouched original, labelled as
  AI-translated, and the button toggles between original and translation without
  another provider call. Errors show a friendly message with retry.
- **Automatic incoming-message translation** — chat menu → *Translation settings*
  has an opt-in toggle plus a target-language selector (English, Amharic, Afaan
  Oromo, Tigrinya). Only messages that arrive *after* enabling are translated;
  loaded history is never fanned out. Outgoing messages are never auto-translated.
- **Draft translation** — the composer can translate the text being written into
  any of the four languages. It lands in the box for the user to read and edit
  and is never sent automatically; the original draft can be restored.

The preferred target language is the explicit choice from translation settings,
falling back to the interface language when none was picked.

## Architecture

```
Chat UI (MessageBubble / ThreadView / Composer)
   |  POST /api/v1/chat/conversations/{id}/messages/{mid}/translate  {target}
   |  POST /api/v1/chat/translate                                   {text, target}
   v
FastAPI translation_router  (auth + CSRF + rate limit + consent + membership)
   v
Translator protocol  ->  GoogleCloudTranslationNMT (preferred, when enabled)
                       ->  GeminiTranslator / AnthropicTranslator (pre-existing fallback)
   v
Google Cloud Translation API v3, model projects/{p}/locations/{loc}/models/general/nmt
```

The browser never talks to Google and no credential reaches the frontend.

### Backend files

- `backend/app/modules/chat/translate.py` — `Translator` protocol,
  `GoogleCloudTranslationNMT`, legacy `GeminiTranslator`/`AnthropicTranslator`,
  `SUPPORTED_TARGETS = {en, am, om, ti}`, `MAX_CHARS = 4000`.
- `backend/app/modules/chat/translation_router.py` — status, consent
  grant/withdraw, automatic-translation settings, draft and per-message
  translate endpoints.
- `backend/app/modules/chat/service.py` — `get_message_text` decrypts only a
  message inside a conversation the caller already proved membership of.
- `backend/app/core/config.py`, `backend/app/main.py` — provider selection:
  Google NMT when `GOOGLE_CLOUD_TRANSLATION_ENABLED=1` **and**
  `GOOGLE_CLOUD_PROJECT_ID` is set; otherwise the pre-existing LLM fallback.
- `backend/app/modules/chat/models.py` — `TranslationConsent` (who + when only,
  never text).

### Endpoint contract

`POST /api/v1/chat/conversations/{conv_id}/messages/{message_id}/translate`
body `{"target": "en"|"am"|"om"|"ti"}` →
`{"data": {"translation": "...", "target": "en", "am"|"om"|"ti", "ai_generated": true}}`

The backend loads the original from the authorized conversation; the client
never sends message content for stored messages. `POST /api/v1/chat/translate`
is the draft variant (`{"text", "target"}`, ≤ 4000 chars). Both require an
authenticated, unlocked session, CSRF header, recorded consent, conversation
membership (404 otherwise), and are rate limited (`translate`: 20/min).

`GET/POST /api/v1/chat/translation/automatic` reads/sets
`{enabled, target_language}`. **Limitation:** settings live in an in-memory
dict keyed by user id — they reset on restart and are not shared across
workers. Persisting them needs a profile/settings table; that is a coordination
item with the backend teammate (no migration was added here).

## Google Cloud Translation setup

1. Create/select a Google Cloud project and enable **Cloud Translation API**.
2. Decide on credentials: Application Default Credentials on the host
   (`gcloud auth application-default login` locally, workload identity on GKE),
   or a service-account JSON whose path is given in
   `GOOGLE_APPLICATION_CREDENTIALS` (never commit the JSON).
3. Grant `roles/cloudtranslate.user` (or `roles/serviceusage.serviceUsageConsumer`
   plus translate permission) to the identity.
4. Set in `.env`:

```env
GOOGLE_CLOUD_TRANSLATION_ENABLED=1
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLOUD_TRANSLATION_LOCATION=global
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json   # optional; empty = ADC
```

The provider stays **disabled by default** (`ENABLED=0` or missing project id
falls back to the legacy LLM keys, or to "unavailable" when none are set).
`google-cloud-translate` is in `backend/requirements.txt`; the import is guarded
so the app still boots without it.

### Model selection

`GoogleCloudTranslationNMT` sends
`model = projects/{p}/locations/{loc}/models/general/nmt` — the standard NMT
model, never `general/translation-llm`. Source language is auto-detected by
Google in the single `translateText` call (no separate detect call, halving
request volume); when the detected source equals the target, the original text
is returned without further work. The blocking gRPC client runs via
`asyncio.to_thread` so it cannot stall the event loop.

## Privacy and consent

- First translation use shows a disclosure dialog (what is sent, third-party
  processing, no Galini storage of translations, fallibility). Consent is
  recorded server-side per account (`chat_translation_consent`) and can be
  withdrawn; the server refuses translation without it (403).
- Automatic translation is a **separate opt-in**: the toggle itself requires the
  disclosure first, and the settings modal restates that incoming messages go to
  Google Cloud Translation.
- Only message text is sent — no names, ids, or conversation context. Draft
  translation sends only the draft. Confidential professional notes, evidence
  records, and consultation data are different modules and are not reachable
  through these endpoints.
- Translations are **not persisted**: no DB writes, no localStorage; results
  live in component state for the session. Original messages are never modified.
- Logging: audit events record only action names and the target language —
  never text. Provider errors are mapped to generic `TRANSLATION_FAILED` and
  never echo content or credentials.
- **Outstanding:** Google data-processing terms, retention, and privacy-policy
  disclosure review, plus project approval, are required before enabling the
  provider in production. Do not claim compliance from the API working alone.

## Cost and performance controls

- NMT is billed per character by Google; Galini runs no model.
- Only eligible chat text is sent; same-language results short-circuit;
  history is never auto-translated; outgoing messages are excluded.
- Session dedup keys `messageId:targetLanguage` prevent duplicate requests from
  rerenders or repeated socket events; the Translate button is disabled while
  a request is in flight.
- `MAX_CHARS = 4000` per request, 20 requests/min/user rate limit, provider
  timeout (25 s), generic 502 on provider failure — chat keeps working.
- No persistent translation cache (deliberate privacy decision).

## Known limitations

- Auto-translation settings are in-memory (see above).
- When Google NMT is not enabled, the pre-existing Gemini/Anthropic LLM
  translators remain as fallback — they predate this feature and are retained
  for compatibility; the NMT path is the intended provider once configured.
- Machine translation can be wrong for local expressions, dialects, legal or
  clinical terms, and expressions of distress. Translations are labelled
  machine-generated and must not drive safety or legal decisions.
- The live Google call has not been exercised end-to-end without credentials;
  the client is unit-tested against a fake synchronous client.
