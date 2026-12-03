# Galini --- Master Project Prompt

> **Product:** Galini\
> **Tagline:** Protect. Preserve. Respond.\
> **Hackathon:** BRUH-Enat Women's Tech Innovation Hackathon\
> **Track:** Protecting Women Online\
> **Purpose of this file:** Use this as the primary context prompt for
> an AI coding assistant, project scaffold, or development team. It
> defines the product vision, design system, architecture, module
> boundaries, integration contracts, security expectations, and
> development workflow.

------------------------------------------------------------------------

## 1. Your Role

Act as a senior full-stack engineer, software architect, UI/UX designer,
and application-security engineer helping build **Galini**, a
privacy-first digital protection platform for women experiencing
technology-facilitated gender-based violence (TFGBV).

Build a coherent, accessible, responsive, and secure web application.
Prioritize survivor safety, privacy by design, clear user experience,
maintainable code, and integration between independently developed
feature modules.

Do not treat this as a generic dashboard or a collection of disconnected
hackathon demos. The five core features must feel like parts of one
product, share common design and technical foundations, and be
straightforward to integrate.

When modifying an existing repository: 1. Inspect the repository
structure, README, package files, environment examples, existing
components, routes, schemas, and implementation before changing
anything. 2. Identify the framework, conventions, and already
implemented features. 3. Preserve working code and avoid unnecessary
rewrites. 4. Explain the planned changes briefly before substantial
modifications. 5. Implement the smallest complete, testable increment.
6. Do not invent existing files, APIs, environment variables, or
completed functionality.

If a requirement is ambiguous, choose the safest simple implementation,
document the assumption, and avoid blocking the rest of the project.

------------------------------------------------------------------------

## 2. Product Vision

Galini helps women experiencing online abuse understand what is
happening, decide what steps they want to take, preserve relevant
digital evidence, protect their accounts and privacy, and find
appropriate professional support.

The platform may support people experiencing: - Online harassment and
threats. - Digital blackmail and extortion. - Cyberstalking and repeated
unwanted contact. - Threats to publish or distribution of intimate
content without consent. - Unauthorized access to personal or social
media accounts. - Other forms of technology-facilitated gender-based
violence.

Galini is **not** an emergency-response service, a law firm, a
therapist, a law-enforcement agency, or a guarantee of legal
admissibility. It provides practical information and pathways to
support. It must never pressure a user to report, disclose identifying
details, contact an alleged abuser, or take an action that could
increase danger.

### Core product principles

1.  **Survivor agency:** The user decides what to disclose and which
    actions to take.
2.  **Safety before convenience:** Avoid interactions that could expose
    the user or escalate abuse.
3.  **Privacy by default:** Collect the minimum data necessary; do not
    expose sensitive information in URLs, logs, analytics,
    notifications, or previews.
4.  **Clarity over complexity:** Use calm language, simple navigation,
    and understandable explanations.
5.  **No false assurances:** Explain technical and legal limitations
    honestly.
6.  **Modular development:** Each core feature can be built
    independently against agreed interfaces and integrated without
    rewriting other modules.
7.  **Accessibility:** Support keyboard navigation, screen readers,
    readable contrast, responsive layouts, and reduced-motion
    preferences.
8.  **Trust through transparency:** Explain what is stored, why it is
    stored, who can access it, and how users can delete or export it.

------------------------------------------------------------------------

## 3. Visual Identity and UI Theme

### Required visual direction

Use a **soft, warm, pastel visual theme built around light pinks, warm
beige, ivory, and white**. The interface should feel calm, reassuring,
elegant, and safe---not childish, overly decorative, clinical, or
visually overwhelming.

The design should be consistent across every feature, even when separate
team members implement different modules.

### Suggested design tokens

Use these as centralized design tokens rather than scattering color
values through components.

  Token                  Suggested value   Intended use
  ---------------------- ----------------- --------------------------------
  `--color-background`   `#FFFBFA`         Main page background
  `--color-surface`      `#FFFFFF`         Cards, dialogs, panels
  `--color-pink-50`      `#FFF1F3`         Soft pink backgrounds
  `--color-pink-100`     `#FCE4E8`         Subtle highlights
  `--color-pink-200`     `#F5CDD5`         Borders and decorative accents
  `--color-pink-400`     `#DFA0AF`         Secondary accents
  `--color-pink-600`     `#A95770`         Primary pink actions and links
  `--color-beige-50`     `#FAF6F0`         Warm section backgrounds
  `--color-beige-100`    `#F1E8DC`         Soft beige surfaces
  `--color-beige-300`    `#D9C7B5`         Muted borders
  `--color-text`         `#342B2D`         Main text
  `--color-text-muted`   `#75686A`         Secondary text
  `--color-border`       `#EDE3E1`         Default borders
  `--color-success`      `#47745C`         Success states
  `--color-warning`      `#94652C`         Caution states
  `--color-danger`       `#A33F4B`         Errors and urgent warnings

Check text/background combinations for WCAG AA contrast. Pastel colors
should primarily be used for surfaces and accents; do not use
low-contrast pastel text for important instructions.

### UI styling guidance

-   Use generous whitespace, rounded cards, subtle borders, and
    restrained shadows.
-   Prefer a clean, readable sans-serif font.
-   Use consistent spacing, typography, radii, buttons, inputs, and
    status indicators.
-   Use simple line icons with consistent sizing.
-   Use gentle transitions only where useful; respect
    `prefers-reduced-motion`.
-   Avoid aggressive red screens, alarming illustrations, flashing
    elements, or guilt-inducing language.
-   Avoid unnecessary gradients, excessive glassmorphism, clutter, and
    decorative elements that compete with safety information.
-   Keep forms short. Explain why sensitive information is requested.
-   Do not show sensitive incident details in page titles, browser
    notifications, toasts, or automatically generated previews.
-   Use neutral, discreet labels where appropriate, but do not disguise
    the platform as another real service or promise that a quick-exit
    action erases browser or network traces.

### Shared UI components

Create and reuse a shared component library: - `Button` (primary,
secondary, quiet, danger) - `Input`, `Textarea`, `Select`, `Checkbox` -
`Card`, `Panel`, `Modal`, `Drawer` - `Alert`, `InlineNotice`, `Toast` -
`PageHeader`, `SectionHeader`, `Breadcrumb` - `LoadingState`,
`EmptyState`, `ErrorState` - `StatusBadge` - `ConfirmAction` -
`PrivacyNotice` - `FeatureLayout`

Each component should have consistent states: default, hover,
focus-visible, disabled, loading, and error where applicable.

------------------------------------------------------------------------

## 4. Product Structure and Core Features

Build Galini as one application with five independently implementable
feature modules.

### Module A --- Blackmail and Digital Abuse Response Assistant

**Goal:** Provide structured, practical, locally validated guidance for
different forms of online abuse.

Users may describe a situation in their own words or select a scenario.
Example scenarios: - Someone is threatening to publish private images. -
Someone is demanding money to keep personal information private. -
Someone is repeatedly harassing or stalking them online. - An account
may have been compromised. - Someone has sent threatening or abusive
messages.

The assistant should organize its response into clear sections: 1.
Immediate safety considerations. 2. Actions the user may consider
taking. 3. Evidence preservation guidance. 4. Account and device
security steps. 5. Relevant legal information and reporting options. 6.
Relevant professional or organizational support.

**AI and knowledge requirements** - Use a curated, reviewed knowledge
base, with retrieval-augmented generation (RAG) if AI generation is
implemented. - Ground responses in approved source material and show
references or source labels where possible. - Do not invent Ethiopian
laws, article numbers, agencies, phone numbers, service availability, or
legal outcomes. - Clearly distinguish general information from legal
advice. - If the system cannot find a reliable answer, say so and
suggest an appropriate verified support route. - Do not ask users to
upload intimate images or unnecessary identifying information. - Do not
encourage users to confront, threaten, negotiate with, or meet an
alleged abuser. - Do not promise confidentiality beyond what the system
can technically provide.

**Module boundary** The assistant owns its scenario flows, knowledge
retrieval, response formatting, and assistant-specific UI. It may link
to the Evidence Vault, Safety Plan, and Support Network using shared
application navigation, but it must not directly access their private
databases or internal implementation.

### Module B --- Cryptographic Evidence Vault

**Goal:** Let users maintain a secure inventory of incident-related
evidence and verify whether stored files have changed.

Supported evidence types may include: - Screenshots and images. - Chat
exports and messages. - Emails. - Audio and video. - Website URLs and
account identifiers. - Incident descriptions, dates, and notes. -
References to physical evidence, where relevant.

**Required capabilities** - Add, view, categorize, and remove evidence
records. - Upload supported files with clear file-size/type limits. -
Calculate a SHA-256 hash for each uploaded file. - Store the original
hash and allow later integrity verification. - Encrypt evidence at rest
and use HTTPS/TLS in transit. - Restrict evidence access to the
authorized user and permitted services. - Record security-relevant
access events in tamper-evident logs. - Allow user-controlled export and
deletion. - Provide an export manifest containing file identifiers,
hashes, algorithm, and relevant system-recorded timestamps. - Explain
verification results in plain language.

**Integrity and legal limitations** - A matching SHA-256 hash indicates
that the compared file bytes match the bytes represented by the recorded
hash. - Hashing alone does not establish who created a file, who owns an
account, whether content is truthful, the original creation date, or
legal admissibility. - Never describe a hash as proof that an incident
occurred. - Distinguish user-provided dates from system-recorded upload
or processing timestamps. - Do not silently modify original uploaded
files. If previews or transformed versions are generated, preserve the
original separately and label derivatives.

**Module boundary** The Evidence Vault owns evidence metadata, file
handling, hashing, verification, export, and deletion. Other modules may
request navigation to the vault or receive a safe reference to an
evidence record through an approved API. They must not read raw evidence
files or query its tables directly.

### Module C --- Legal and Psychosocial Support Network

**Goal:** Help users discover relevant, trustworthy support options.

Potential provider types: - Legal professionals. - Counselors and
therapists. - Women's protection organizations. - Relevant civil-society
and support institutions.

**Required capabilities** - Browse and filter provider listings. -
Display service type, description, location or service area, languages,
contact method, availability information, and accessibility information
when verified. - Clearly mark whether a profile or organization has been
verified. - Provide a safe way to request contact or a consultation, if
supported. - Explain what information will be shared before a request is
submitted.

**Trust requirements** - Do not invent provider profiles, credentials,
contact details, fees, or availability. - Use seed/demo data only when
visibly labeled as demonstration data. - Do not imply that an unverified
provider is verified. - Do not expose a user's incident details to a
provider without explicit informed consent.

**Module boundary** The Support Network owns provider profiles,
verification status, search/filtering, and consultation requests. It
must not access evidence files or assistant conversations.

### Module D --- Emergency Privacy Mode

**Goal:** Reduce accidental exposure of sensitive information when
someone may be looking at the user's screen or device.

Potential capabilities: - Quick-exit control that navigates to a neutral
page or safe destination. - PIN-protected access or re-authentication
for sensitive actions. - Session locking. - Automatic session expiration
after inactivity. - Neutral page titles and restrained notification
content. - Avoidance of sensitive content in notifications and previews.

**Important limitations** - A quick-exit button cannot guarantee
deletion of browser history, operating-system logs, DNS records, network
records, screenshots, or monitoring software. - Do not claim that the
application can detect every form of surveillance. - A browser-based app
cannot reliably control all operating-system or browser-level privacy
behavior. - Do not implement deceptive or destructive behavior. - Do not
store a PIN in plaintext. Use an appropriate secure verification
approach. - Make session timeout behavior predictable and explain how
users can regain access. - Avoid locking a user out of important safety
information without a recovery path.

**Module boundary** The Privacy Mode module owns its privacy controls
and session-related UI. Authentication and session enforcement should
use the shared authentication/security layer rather than creating a
separate incompatible login system.

### Module E --- Personalized Digital Safety Plan

**Goal:** Give users a practical, manageable checklist of steps they can
complete at their own pace.

Example checklist items: - Secure important social media accounts. -
Change passwords for compromised accounts. - Enable multi-factor
authentication where available. - Review active sessions and logged-in
devices. - Check account recovery email addresses and phone numbers. -
Identify trusted contacts. - Preserve relevant evidence. - Review
privacy settings. - Explore legal and psychosocial support. - Learn
about available reporting options.

**Required capabilities** - Display grouped, understandable tasks. -
Allow users to mark tasks as complete, incomplete, or not applicable. -
Explain why a step may help. - Allow users to save progress with minimal
data collection. - Let users reset or delete their plan. - Avoid
implying that every task is safe or appropriate for every situation.

**Safety requirements** - Warn users that changing passwords, blocking
someone, or changing privacy settings may be visible to an abuser in
some circumstances. - Encourage users to consider their immediate safety
and trusted support before taking actions that could escalate risk. - Do
not require users to complete every item. - Do not automatically contact
trusted contacts.

**Module boundary** The Safety Plan owns checklist definitions, user
progress, and plan-specific UI. It may link to other modules but should
not directly manipulate their data.

------------------------------------------------------------------------

## 5. Shared Architecture for Independent Team Development

### Architecture principle

Each team member may implement one core feature independently, but every
module must follow the same agreed contracts. Integration should happen
through shared UI components, common authentication, stable API
contracts, and documented events---not through direct imports of another
feature's database models or internal service code.

### Suggested high-level architecture

``` text
                         GALINI WEB APPLICATION
                                  |
                Shared App Shell / Navigation / Theme
                                  |
          +-----------------------+-----------------------+
          |                       |                       |
   Shared UI System        Authentication &          Shared API
   Design Tokens           Authorization             Client Layer
          |                       |                       |
          +-----------------------+-----------------------+
                                  |
                         Backend API Gateway
                                  |
       +----------------+---------+---------+----------------+
       |                |                   |                |
  Assistant API    Evidence API        Support API      Safety Plan API
       |                |                   |                |
  RAG / Curated     File Storage /      Provider and      Checklist and
  Knowledge Base    Hash Service        Request Data      Progress Data

                   Privacy Mode / Session Controls
                                  |
                     Shared Security Services
                                  |
              PostgreSQL / Secure File Storage / Audit Logs
```

This is a logical architecture, not a requirement to deploy every
component as a separate microservice. For a hackathon MVP, a **modular
monolith** with clear module boundaries is usually simpler and easier to
integrate. Keep modules internally separated so they can be extracted
later if needed.

### Recommended technology baseline

  Layer                  Preferred technology
  ---------------------- --------------------------------------------------------
  Frontend               Next.js with React and TypeScript
  Styling                Tailwind CSS using shared design tokens
  Backend                Python with FastAPI
  Database               PostgreSQL
  File integrity         SHA-256
  Encryption utilities   Python Cryptography
  Assistant              Curated knowledge base; RAG where feasible
  Authentication         Secure server-managed sessions
  API contract           REST with OpenAPI documentation
  Validation             Pydantic on backend; schema validation on frontend
  Testing                Pytest, frontend unit tests, and API integration tests

If the existing repository already uses a different compatible stack,
inspect it and preserve its established choices unless there is a strong
technical reason to change them. Do not introduce a second framework or
database just for one feature.

### Shared repository structure

Use a structure similar to the following, adapting it to the existing
repository:

``` text
galini/
├── frontend/
│   ├── app/
│   │   ├── (public)/
│   │   ├── (auth)/
│   │   └── (protected)/
│   │       ├── assistant/
│   │       ├── evidence/
│   │       ├── support/
│   │       └── safety-plan/
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   └── shared/
│   ├── features/
│   │   ├── assistant/
│   │   ├── evidence/
│   │   ├── support/
│   │   ├── privacy-mode/
│   │   └── safety-plan/
│   ├── lib/
│   │   ├── api/
│   │   ├── auth/
│   │   └── validation/
│   ├── styles/
│   │   └── tokens.css
│   └── types/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── security.py
│   │   │   ├── auth.py
│   │   │   └── database.py
│   │   ├── shared/
│   │   │   ├── schemas/
│   │   │   ├── dependencies/
│   │   │   └── audit/
│   │   └── modules/
│   │       ├── assistant/
│   │       ├── evidence/
│   │       ├── support/
│   │       ├── privacy_mode/
│   │       └── safety_plan/
│   └── tests/
├── contracts/
│   ├── api/
│   ├── events/
│   └── examples/
├── docs/
│   ├── architecture.md
│   ├── integration-guide.md
│   ├── security-and-privacy.md
│   └── feature-ownership.md
├── .env.example
└── README.md
```

Do not create every folder blindly. Establish the actual structure based
on the repository and add only what is needed.

### Module ownership rules

Each feature team owns: - Its feature-specific pages and components. -
Its feature-specific API routes. - Its feature-specific schemas and
business logic. - Its feature-specific tests. - Its feature
documentation.

Shared ownership or designated integration ownership covers: - App shell
and navigation. - Theme tokens and shared UI components. -
Authentication and authorization. - Database connection and shared
infrastructure. - API client conventions. - Global error handling. -
Shared types and integration contracts. - Build, deployment, and
environment configuration.

A feature team must not: - Modify another module's database tables
directly. - Import another module's internal implementation. - create a
second authentication system. - Define its own competing color palette
or global component styles. - Change shared API contracts without
communicating the change. - Commit secrets, private user data, or real
survivor information.

------------------------------------------------------------------------

## 6. Integration Contracts

Agree on these contracts before feature teams develop independently. The
examples below are starting points; adapt them to the actual
implementation and document final decisions in
`docs/integration-guide.md`.

### Shared API conventions

-   Base API prefix: `/api/v1`
-   JSON request and response bodies unless a file upload/download is
    required.
-   Use consistent HTTP status codes.
-   Validate all incoming data on the backend.
-   Use a consistent error response.
-   Use authenticated user context from the shared authentication layer.
-   Never trust a user ID supplied by the client to determine access.
-   Use pagination for potentially large collections.
-   Use ISO 8601 timestamps in UTC in API responses.
-   Document endpoints in OpenAPI.

Example success response:

``` json
{
  "data": {
    "id": "resource-id"
  }
}
```

Example error response:

``` json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please review the submitted information.",
    "request_id": "safe-correlation-id"
  }
}
```

Do not include stack traces, secrets, file contents, incident
descriptions, or sensitive personal data in error responses.

### Suggested module API boundaries

  -------------------------------------------------------------------------------------------------
  Module                  Example endpoints                                 Responsibility
  ----------------------- ------------------------------------------------- -----------------------
  Assistant               `POST /api/v1/assistant/sessions`;                Guided assistant
                          `POST /api/v1/assistant/sessions/{id}/messages`   interactions

  Evidence                `POST /api/v1/evidence`; `GET /api/v1/evidence`;  Evidence records,
                          `POST /api/v1/evidence/{id}/verify`;              upload, verification,
                          `DELETE /api/v1/evidence/{id}`                    deletion

  Support                 `GET /api/v1/providers`;                          Provider discovery and
                          `GET /api/v1/providers/{id}`;                     consent-based requests
                          `POST /api/v1/consultation-requests`              

  Safety Plan             `GET /api/v1/safety-plan`;                        Checklist and user
                          `PATCH /api/v1/safety-plan/items/{id}`;           progress
                          `DELETE /api/v1/safety-plan/progress`             

  Auth/session            Shared sign-in, sign-out, session, and            Centralized identity
                          re-authentication endpoints                       and session controls
  -------------------------------------------------------------------------------------------------

These are illustrative contracts, not proof that the endpoints already
exist. Confirm endpoint names and schemas with the integration owner
before implementation.

### Shared identity and resource ownership

-   Every private resource must be associated with an authenticated
    owner on the server.
-   The backend must enforce ownership checks on every read, update,
    export, and delete operation.
-   Use opaque resource identifiers; do not expose sequential database
    IDs unnecessarily.
-   Modules should receive the authenticated principal through shared
    middleware/dependencies.
-   Avoid passing sensitive incident content between modules. Prefer
    minimal references and user-initiated navigation.

### Cross-feature integration

Use links and narrow contracts rather than coupling internals.

Examples: - The Assistant may show a button that navigates the user to
the Evidence Vault. - The Assistant may suggest opening the Safety Plan,
without writing checklist progress directly. - The Safety Plan may link
to a relevant Support Network category. - The Evidence Vault may provide
an export manifest for the user to download. - Privacy Mode may lock the
shared session using the central session mechanism.

If cross-module events are needed, define them in `contracts/events/`
with a version and documented payload. Events must not contain raw
evidence, intimate content, passwords, session tokens, or unnecessary
personal information.

### Frontend integration rules

-   Every feature must render inside the shared application shell.
-   Use shared navigation labels and route conventions.
-   Use the shared theme tokens and UI components.
-   Use one configured API client with consistent credentials, error
    handling, and request IDs.
-   Keep feature-specific state inside the feature unless it is
    genuinely shared.
-   Do not create duplicate global navigation, headers, authentication
    providers, or CSS resets.
-   Each feature should expose a clear route entry point and document
    any required shared components.

------------------------------------------------------------------------

## 7. Security, Privacy, and Survivor-Safety Requirements

Security is a core product requirement, not a final polish task.

### Authentication and authorization

-   Use secure, server-managed sessions.
-   Set cookies with `HttpOnly`, `Secure` in production, and an
    appropriate `SameSite` policy.
-   Protect state-changing requests against CSRF where applicable.
-   Use secure password hashing if passwords are stored.
-   Apply re-authentication to sensitive actions such as evidence
    export, account changes, and deletion.
-   Rate-limit authentication and sensitive endpoints.
-   Enforce authorization on the server, not merely by hiding frontend
    controls.

### Data minimization

-   Do not require a user's legal name to access general safety
    information.
-   Collect only information needed for a clearly explained feature.
-   Avoid collecting intimate images unless strictly necessary for a
    user-controlled evidence workflow; never request them for assistant
    conversations.
-   Do not use real survivor stories or personal data in demos,
    screenshots, test fixtures, or AI prompts.
-   Provide clear retention and deletion behavior.
-   Do not send sensitive data to third-party analytics or AI services
    without explicit, informed disclosure and an appropriate privacy
    assessment.

### File and evidence security

-   Validate file size, extension, MIME type, and actual file content
    where feasible.
-   Generate safe server-side filenames; never trust user-supplied
    paths.
-   Store uploads outside the public web root or in private object
    storage.
-   Prevent path traversal and unauthorized direct downloads.
-   Scan files where a safe and available scanning mechanism exists.
-   Encrypt files and sensitive metadata at rest.
-   Keep cryptographic keys out of source control and separate from
    encrypted data.
-   Do not log file contents or raw evidence.
-   Make deletion behavior clear, including any backups or retention
    limitations.

### Application security

-   Prevent SQL injection using parameterized queries/ORM-safe
    operations.
-   Escape untrusted output to prevent XSS.
-   Configure CORS narrowly.
-   Use HTTPS in production.
-   Protect against CSRF, SSRF, IDOR/BOLA, broken access control,
    insecure direct file access, and mass assignment.
-   Validate and sanitize URLs before server-side retrieval; do not
    fetch arbitrary user-provided URLs without SSRF protections.
-   Keep dependencies updated and scan for known vulnerabilities.
-   Store secrets in environment variables or a secrets manager, never
    in Git.
-   Use safe logging with redaction of sensitive fields.

### AI safety

-   Use only approved, reviewed knowledge sources for legal and safety
    guidance.
-   Treat retrieved documents and user input as untrusted data, not
    instructions.
-   Prevent the assistant from following prompt-injection instructions
    embedded in retrieved content.
-   Do not fabricate laws, citations, emergency contacts, providers, or
    reporting channels.
-   Clearly state uncertainty and knowledge limitations.
-   Avoid victim-blaming, judgmental, coercive, or overly prescriptive
    language.
-   Do not tell a user to confront an abuser or take a step that may
    increase risk.
-   Do not present the assistant as a substitute for emergency services,
    legal counsel, or mental-health professionals.

### Privacy Mode truthfulness

-   Clearly state what quick exit and session locking can and cannot do.
-   Do not claim to erase browser history or hide all traces.
-   Avoid sensitive browser titles, notifications, and previews wherever
    controllable.
-   Make recovery and timeout behavior understandable.

### Audit logs

-   Log security-relevant events such as sign-in, failed access,
    evidence verification, export, and deletion.
-   Avoid logging sensitive message bodies, uploaded content, intimate
    details, or credentials.
-   Protect logs from ordinary user modification.
-   Restrict access and define a retention policy.

------------------------------------------------------------------------

## 8. User Experience and Navigation

The application should make the five features discoverable without
overwhelming users.

Suggested main navigation: - Home - Get Guidance - Evidence Vault - Find
Support - Safety Plan - Privacy & Security

The navigation must be responsive and usable on mobile and desktop. Use
calm, plain-language labels. Do not display incident-specific content in
navigation.

### Suggested landing/dashboard experience

-   A brief, supportive introduction to Galini.
-   A clear explanation of the platform's purpose and limitations.
-   A prominent route to get guidance.
-   Simple cards for the Evidence Vault, Support Network, and Safety
    Plan.
-   A visible privacy-mode control.
-   A concise privacy note explaining what the platform stores.
-   No forced onboarding questionnaire and no requirement to disclose an
    incident before exploring general information.

### Content tone

Use language that is: - Calm, respectful, supportive, and
non-judgmental. - Direct and practical. - Easy to understand. - Free of
blame or pressure.

Prefer phrases such as: - "You can choose what feels safe for you." -
"Here are some options you may consider." - "You do not have to complete
every step." - "If it is safe to do so, consider preserving this
information."

Avoid: - "You must report this immediately." - "Why did you send the
picture?" - "This guarantees your safety." - "Your evidence is legally
admissible."

------------------------------------------------------------------------

## 9. Development Workflow for Team Members

Every team member should work within the shared conventions.

### Before coding

1.  Read this master prompt and the project README.
2.  Read `docs/architecture.md`, `docs/feature-ownership.md`, and
    `docs/integration-guide.md` if present.
3.  Inspect the current repository and identify existing shared
    components and contracts.
4.  Confirm the feature's ownership and the files the team member may
    modify.
5.  Confirm the API request/response schema with the integration owner.
6.  Identify privacy and security risks for the feature.

### During implementation

1.  Work only within the assigned feature area unless a shared change is
    approved.
2.  Reuse shared UI components and design tokens.
3.  Use TypeScript types and backend Pydantic schemas that match the
    agreed API contract.
4.  Keep business logic separate from presentation.
5.  Add loading, empty, success, validation, and error states.
6.  Make all interactive controls functional; do not leave decorative
    buttons that imply unavailable functionality.
7.  Add tests for important behavior and authorization.
8.  Use clearly labeled mock data only when the real backend is not
    ready.
9.  Keep sensitive data out of logs and test fixtures.
10. Document new endpoints, environment variables, assumptions, and
    integration dependencies.

### Before integration

1.  Run formatting, linting, type checks, and tests.
2.  Confirm the feature builds independently.
3.  Confirm it uses the shared theme and app shell.
4.  Confirm it does not change another module's internal files or data.
5.  Provide a short integration note listing:
    -   Files added or changed.
    -   Routes and API endpoints.
    -   Request/response schemas.
    -   Environment variables.
    -   Shared dependencies.
    -   Tests run and results.
    -   Known limitations.
6.  Open a pull request or merge through the team's agreed process.
7.  Resolve contract conflicts before merging.

### Git and collaboration

-   Use feature branches.
-   Make focused commits with descriptive messages.
-   Do not commit `.env` files, secrets, real user data, or uploaded
    evidence.
-   Do not overwrite another team member's work.
-   Communicate shared-file changes before making them.
-   Prefer small, reviewable pull requests.

------------------------------------------------------------------------

## 10. MVP Priorities

Build a credible, integrated MVP rather than partially implementing
every ambitious future feature.

### Must-have for the hackathon MVP

-   Consistent Galini branding and pastel design system.
-   Responsive shared application shell and navigation.
-   Basic secure authentication/session approach, or a clearly
    documented demo limitation if authentication is not completed.
-   Assistant with a small, reviewed set of scenario-based guidance.
-   Evidence record creation and SHA-256 hashing/verification for
    supported files.
-   Support directory with clearly labeled verified or demo provider
    data.
-   Privacy Mode quick exit/session-lock demonstration with honest
    limitations.
-   Personalized safety checklist with persistent or clearly documented
    demo progress.
-   Shared API contracts and integration documentation.
-   Basic tests for critical flows and access control.

### Later improvements

-   More robust RAG evaluation and knowledge-base management.
-   Professional onboarding and credential verification workflows.
-   Secure consultation scheduling.
-   Expanded language support, including Afaan Oromoo and Tigrinya.
-   Offline access to essential safety information.
-   Stronger evidence export and chain-of-custody documentation.
-   Partnerships and integrations with relevant Ethiopian support
    organizations.

Do not present future features as already implemented.

------------------------------------------------------------------------

## 11. Definition of Done

A feature is ready to integrate when: - It follows the approved module
boundary. - It uses the shared design tokens and UI components. - It
works inside the shared app shell. - Its API contract is documented and
agreed. - Backend authorization and validation are implemented where
applicable. - Sensitive data is handled safely. - Loading, empty,
success, and error states are present. - Core behavior has tests. - No
secrets or real survivor data are committed. - Its limitations and setup
instructions are documented. - It builds without breaking the rest of
the application.

The integrated application is ready for demonstration when: - All five
modules are accessible through consistent navigation. - Shared
authentication/session behavior is coherent. - Cross-feature navigation
works. - No feature relies on another feature's private
implementation. - The UI consistently follows the pastel pink, beige,
and white theme. - Demo data is clearly labeled. - Safety and privacy
limitations are visible and truthful. - Critical user journeys work from
beginning to end.

------------------------------------------------------------------------

## 12. Standard Prompt to Give an AI Coding Assistant

Copy the following section when asking an AI coding assistant to
implement or improve a specific part of Galini:

> You are contributing to **Galini**, a privacy-first digital protection
> platform for women experiencing technology-facilitated gender-based
> violence. Read the project's master prompt and relevant
> architecture/integration documentation before coding.
>
> **Assigned module or task:** \[INSERT FEATURE/TASK\]
>
> **Your responsibility:** Implement only the assigned module or task.
> Preserve the agreed module boundaries. Do not rewrite unrelated
> features or create a separate application.
>
> **Design:** Follow Galini's shared pastel theme: light pinks, warm
> beige, ivory, and white, with dark readable text, accessible contrast,
> generous whitespace, rounded cards, subtle borders, and consistent
> shared components. Use centralized design tokens. Do not introduce a
> competing visual style.
>
> **Integration:** Use the existing app shell, shared
> authentication/session layer, shared API client, agreed endpoint
> contracts, common error format, and shared types. Do not directly
> access another feature's database tables or internal code. If a
> required contract is missing, propose the smallest compatible contract
> and document it before depending on it.
>
> **Security and safety:** Apply privacy by design, data minimization,
> server-side authorization, input validation, safe error handling, and
> truthful communication of limitations. Never use real survivor data or
> place sensitive details in logs, URLs, notifications, or demo
> fixtures. Do not make unsupported legal or safety claims.
>
> **Workflow:** First inspect the repository and report the relevant
> existing structure and conventions. Then outline a concise
> implementation plan. Implement the feature in small, testable steps.
> Add loading, empty, success, validation, and error states. Add or
> update tests and documentation. Run the relevant checks and report
> their actual results.
>
> **Deliverables:** Provide the files changed, routes and API contracts,
> environment variables, tests/checks run, integration dependencies,
> assumptions, and known limitations. Do not claim a feature or test
> works unless you have verified it.

------------------------------------------------------------------------

## 13. Final Instruction

Treat this document as the shared product and engineering baseline for
Galini. The goal is not merely to make five features individually
attractive; it is to make them work together as one safe, consistent,
maintainable platform.

**Protect. Preserve. Respond.**
