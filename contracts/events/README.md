# Cross-module events

This MVP uses in-process audit logging rather than a message bus.

Security-relevant event types:

- `auth.registered` `auth.login` `auth.login_failed` `auth.logout`
- `evidence.created` `evidence.verified` `evidence.exported` `evidence.deleted`
- `support.consultation_requested`
- `privacy.pin_set` `privacy.locked` `privacy.unlocked` `privacy.unlock_failed`

Payloads must not include raw evidence, message bodies of assistant chats, passwords, or PINs.
