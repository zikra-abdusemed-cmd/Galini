# Feature ownership

| Feature | Backend | Frontend |
| --- | --- | --- |
| Shared shell / theme | `app/core`, `app/shared` | `components/`, `styles/` |
| Auth | `app/modules/auth` | `app/login`, `app/register` |
| Assistant | `app/modules/assistant` | `app/(app)/assistant` |
| Evidence | `app/modules/evidence` | `app/(app)/evidence` |
| Support | `app/modules/support` | `app/(app)/support` |
| Privacy mode | `app/modules/privacy_mode` | `app/(app)/privacy`, `LockScreen` |
| Safety plan | `app/modules/safety_plan` | `app/(app)/safety-plan` |

Do not import another module’s router, models, or knowledge files from a feature you do not own. Use HTTP APIs and navigation links.
