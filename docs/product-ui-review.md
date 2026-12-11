# Galini product UI route checklist

The current landing at `/` and `/landing` is the visual reference. Product screens reuse its cream, warm paper, existing serif and sans stacks, quiet borders and deep rose. The product frame adds no artwork or large marketing hero. Semantic status colors remain distinct. The homepage artwork, content, and layout are unchanged. The showcase slot clips its fixed-width pre-hydration frame so it cannot expand the page on mobile.

| Routes and states | UI review checklist |
| --- | --- |
| `/`, `/landing` | Reference, artwork, links into guest help, mobile viewport. |
| `/welcome` | Older awareness page, resource and disclosure styling, optional once-only decorative edge. |
| `/guidance`, `/assistant` | Guest and saved versions, scenario selection, question form, sources, expandable answer groups, no animated sensitive text. |
| `/support-directory`, `/support` | Guest directory and verification labels, signed-in filters and consultation dialog including keyboard dismissal. |
| `/emergency`, `/safety` | Direct public access, contact link targets and safety-reading cards. Emergency controls do not animate on entry. No calls placed in testing. |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | Shared form frame, labels, errors, recovery states, ordinary versus role-specific destinations. No email delivery needed for visual checks. |
| `/home`, `/evidence`, `/safety-plan`, `/privacy` | Survivor workspace, vault forms and upload, plan and optional resources, session lock and exit. |
| `/support/chat` | Chat list and thread layout, composer, consent and translation dialogs, signed-out gate. |
| `/professional-application`, `/lawyer/dashboard`, `/psychologist/dashboard`, `/counsellor/dashboard` | Application form and role-specific dashboards, authorization preserved. |
| `/admin`, `/admin/users`, `/admin/professional-applications`, `/admin/consultations`, `/admin/providers`, `/admin/activity` | Role gate, active navigation, compact filters and independently scrollable data tables. |
| Not found, loading, locked, signed out | Readable fallback surfaces, no protected content shown while locked or signed out. |

Verification targets are 320, 390, 768 and 1440 px, reduced motion, keyboard focus, and long English, Amharic, Afaan Oromoo and Tigrinya labels. Run backend and browser fixtures only against a disposable database and upload directory. The backend suite contains a legacy fixture that resets its configured database and upload directory.
