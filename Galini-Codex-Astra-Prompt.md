# Galini · Project-wide UI and motion implementation

You are Codex Astra working inside the existing Galini repository. Implement a complete visual and interaction pass across every user-facing route. Use the current landing page at https://galini-seven.vercel.app/ and its local implementation as the design reference. Work directly in the project, run it, inspect the rendered result, fix regressions and finish the implementation. A design proposal alone is incomplete.

## 1. What the finished product should feel like

When I click Get Guidance, I want the flower wordmark, typography, colors, spacing and controls to make it obvious that I am still in Galini. I want to see my next action right away. When I choose a situation, the interface should acknowledge my action gently. When I am reading, the screen should settle. When I need to leave, the page should respond immediately.

Carry the warm, human quality of the meadow illustration through the product with color, type, light, and a few purposeful movements. Preserve the landing page's existing composition and copy. The site supports people dealing with gender-based violence. Give people control over what they read, disclose, play and open. Keep urgent and sensitive screens quiet.

Priority order, highest first

1. Preserve core behavior, access boundaries, safety controls, privacy and data integrity.
2. Preserve legibility, keyboard access, localization and responsive usability.
3. Unify the visual system and bring attention to the right actions.
4. Add motion and depth where they help.

When an effect conflicts with a higher priority, simplify that effect and keep working on the rest of the project.

## 2. Establish the baseline and implement in stages

- Read applicable project instructions. Inspect the working tree, package manager, framework, route definitions, layouts, styles, shared components, asset paths, translations and test scripts. Preserve existing work, including uncommitted edits.
- Run the local project using its documented setup. Inspect the landing page and representative internal screens at a desktop width and a phone width before editing. Use the local landing source when the deployment is inaccessible or differs from the branch. Record meaningful discrepancies and preserve newer local functionality.
- Build a working inventory of every rendered route, nested layout, dynamic detail screen, dialog, drawer, role-specific view, auth step, empty state, loading state, error boundary and fallback screen. Include professional or administrative interfaces wherever the repository has them. Identify which screens inherit changes from the same layout. Do not create routes just because a name appears in this brief.
- Identify how auth, guest access, quick exit, locale switching, form submissions, uploads, consent, persistence, streaming and navigation currently work. Record existing failures before changing UI. Use local fixtures or sanctioned test accounts. Keep real user data out of screenshots and logs.
- Start with shared tokens and a single representative flow from the homepage into Guidance. Inspect the result in a browser, refine the shared treatment, then carry it across all remaining routes. Continue through verification without waiting for a design checkpoint.
- Prefer small changes to existing components. Reuse the project's styling system and motion primitives. Keep server-rendered pages server-rendered where possible. Isolate browser-only decoration in small components. Avoid framework migrations, global CSS resets, broad dependency upgrades and new animation packages for effects CSS can handle.

## 3. Functional boundaries

Treat this as a presentation change. Preserve all existing routes, URLs, query parameters, hashes, redirects, return destinations, deep links, browser history behavior, authorization checks, role visibility, session expiry and sign-out flows.

Keep API contracts, server actions, database schemas, encryption, file handling, upload validation, message delivery, retry behavior, request cancellation, consent, audit behavior and storage policies intact. Do not introduce analytics, session replay, third-party scripts, persisted UI choices about abuse topics, or sensitive details in URLs, titles, notifications or logs.

Keep field names, control types, IDs, labels, refs, validation schemas, error relationships, submit types, form ownership, disabled conditions, event handlers and test hooks. Avoid changing component keys or duplicating forms across responsive breakpoints. A resize, menu change or animation must never clear a draft, submit a form, create an extra network request, or remount an active conversation.

Preserve the exact meaning and visibility of safety copy, privacy disclosures, review dates, provider status, contact information, research qualifiers and translations. Keep quick exit and Emergency distinct. Preserve the existing exit destination, history handling, keyboard shortcut if present and warning about browser or network records. Never add a confirmation, transition delay or loading screen in front of an urgent action.

## 4. Use the actual Galini design system

The current public reference has a rounded meadow scene, a flower wordmark, a transparent hero header, “Protecting women online”, “Explore digital safety”, “How Galini helps” and a second meadow near “Your story belongs to you.” The tools section uses a narrow introduction beside a wider list of separated rows. Use that quiet two-column rhythm as the main reference for interior pages. Preserve the current navigation and the separate Resources, Privacy and Demo destinations.

### Palette

Use the existing variables. These values were observed on the public landing page. Confirm them in the active branch, keep the original definitions and reference them through shared semantic aliases where useful. Do not add new brand colors, replace the existing palette, recolor artwork or invent a dark theme. For an existing alternate theme, preserve its behavior and test it separately.

| Existing token | Reference | Role |
| --- | --- | --- |
| --color-beige-50 | #FAF6F0 | Warm canvas and quiet sections |
| --color-background | #FFFBFA | Paper surfaces, forms and glass fallback |
| --color-surface | #FFFFFF | Inputs, high-clarity surfaces and text on rose |
| --color-text | #342B2D | Headings, body, field labels and essential information |
| --color-text-muted | #75686A | Secondary details where contrast allows |
| --color-border | #EDE3E1 | Quiet separators and decorative edges |
| --color-beige-100 / --color-beige-300 | #F1E8DC / #D9C7B5 | Warm surface and border variations |
| --color-pink-50 / --color-pink-100 | #FFF1F3 / #FCE4E8 | Hover and selected backgrounds |
| --color-pink-200 / --color-pink-400 | #F5CDD5 / #DFA0AF | Decorative accents and fine rules |
| --color-pink-600 / --color-pink-700 | #A95770 / #8F4660 | Accent details, primary actions, links and focus |
| --color-success / --color-warning / --color-danger | #47745C / #94652C / #A33F4B | Existing status meanings, with text or icons |

Use deep rose selectively. One principal action in a task group should be easiest to find. Use the landing page's paper-filled outline for secondary actions and clear text links for quieter destinations. Use a distinct cue besides hue for an active page, selected item or error. Use a stronger existing token for any essential boundary that the pale border cannot communicate.

### Typography and proportion

- Use the original wordmark asset and its natural aspect ratio wherever the Galini brand appears. Confirm the current equivalents of /landing/galini-wordmark.webp, /landing/meadow.webp and /landing/meadow-footer.webp. Keep the meadow scenes on the public page. Do not add a large illustration above every form.
- Inherit the landing page's actual display stack, weights and line spacing. Its declared stack includes Iowan Old Style, Palatino Linotype, Palatino, Georgia and Noto Sans Ethiopic. Match the rendered result across platforms. Use the existing system sans stack with Ethiopic fallbacks for body and interface text. Keep the original fonts and avoid introducing remote font requests.
- Use the landing hero's large scale only in its existing setting. For interior screens, start with 32–44 px page titles, 24–32 px sections, 18–22 px item headings, 16–18 px body and 14–16 px supporting text. Allow more line height for Ethiopic scripts. Use fluid sizing, natural line breaks and rem units. Avoid forced uppercase or exaggerated tracking on translated labels.
- Use the landing gutter and section variables where available. Its observed gutter is clamp(1rem, 5vw, 4rem) and section space is clamp(2rem, 5vw, 4rem). Start with 16–20 px phone gutters, 24–32 px tablet gutters and 40–64 px desktop gutters. Use 4, 8, 12, 16, 24, 32, 48 and 64 px as spacing steps.
- Keep reading lines around 60–72 characters. Let forms use about 640–720 px, authentication about 420–480 px, and directories or workspaces about 1080–1200 px where appropriate. Align headings, field edges, lists, and actions along deliberate vertical lines. Do not stretch short forms across an ultrawide viewport.
- Match the current buttons at approximately 9 px radius and 44–48 px minimum height. Use about 12–16 px corners for contained panels and 18–22 px for floating dialogs. Reserve the larger radius for artwork. Prefer clear spacing and one divider to multiple nested cards, pills and badges.

## 5. Add restrained glassmorphism

Create a reusable glass treatment in the existing styling layer. Use it on the interior navigation when content scrolls beneath it, compact floating controls, and the outer edge of an existing menu or preview. Leave the hero header transparent while it sits over open sky. The landing digital-safety callout already uses a light tint, fine rose rule and subtle blur. Borrow that treatment for brief contextual guidance.

An initial CSS recipe follows. Adapt names to the repo and scope it to suitable surfaces.

```css
.galini-glass {
  background: var(--color-background);
  border: 1px solid var(--color-border);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--color-surface) 66%, transparent),
              0 8px 24px -16px color-mix(in srgb, var(--color-text) 19%, transparent);
}

@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .galini-glass {
    background: color-mix(in srgb, var(--color-background) 86%, transparent);
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
  }
}

@media (prefers-reduced-transparency: reduce), (forced-colors: active) {
  .galini-glass {
    background: var(--color-background);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
  }
}
```

Use an opaque fallback when contrast is uncertain. Where backdrop content could include private messages, evidence, account details or form entries, use solid surfaces. Keep actual inputs, results, safety instructions, contact details and long reading areas opaque. Avoid stacked blurs, full-screen filters and animated blur radii. Verify that glass does not create a stacking context that blocks menus, focus outlines or quick exit.

## 6. Shared patterns

- Unify public and product headers using the same wordmark, alignment, text sizing, active-link style, language control, exit treatment and mobile spacing. Preserve each layout's existing destinations and permission checks. Keep the product's quick-exit explanation visible. On smaller screens, move secondary navigation into an accessible menu if necessary. Keep urgent controls directly reachable.
- Give interactive elements complete default, hover, focus-visible, pressed, selected, disabled, loading and error states where applicable. Distinguish links from actions. Use actual browser controls and keep the native select when it serves the language picker well.
- For forms, keep labels visible above inputs, keep hints and errors near the right field, and avoid moving submit controls during pending states. Preserve autocomplete, password-manager compatibility, paste support, native keyboards and text selection. Keep typed content visible while correcting errors.
- Use the existing icon set with consistent line weight and optical sizing. Reserve icons for useful distinctions. Hide decorative icons from assistive technology. Make compact icon buttons easy to tap and give them accessible names.
- Preserve dialog focus containment, Escape behavior, return focus and existing dismiss rules. Keep dismiss, cancel and destructive actions visually distinct. Use short inline feedback for state changes. Important errors must remain visible until resolved.
- Unify loading, empty, unavailable, unauthorized, offline and retry views that exist. Keep useful actions visible. Prevent a flash of empty content before data arrives. Never show invented progress, availability, saved status or successful delivery.

## 7. Apply the design to each flow

Use these observed public routes as anchors. For protected or branch-specific features, inspect their actual implementation first and adapt the closest pattern. Keep all existing functionality even if omitted here.

### Landing page · /

- Keep the hero's existing frame, figure on the left, copy in the sky, buttons, guest-access note, Emergency action and #tools link. Keep the footer meadow and the current section order. Preserve the original image aspect ratios and face placement across breakpoints.
- As the page scrolls past the hero, give the meadow a small depth effect. Translate the existing image downward relative to its scrolling frame by 0–14 px over the first 200 px of native scrolling. Clip it within the rounded frame and provide enough image bleed to avoid exposed edges. Keep text and controls in ordinary document flow. Use the single image as supplied. Disable the effect if the crop cannot accommodate it.
- As “Explore digital safety” enters view, draw its existing vertical rose rule from top to bottom over 300 ms. Its text is readable from the start.
- In “How Galini helps”, retain the introduction, actual guest filter, account labels and separated tool rows. Let a fine divider extend once across the row on entry. On hover or keyboard focus, tint the row subtly and move its existing directional cue by 3 px. Make the guest filter change immediately and preserve keyboard focus. Never animate a hidden or unauthorized option back into view.
- Let the footer meadow provide the visual ending. A single reveal of the decorative edge is enough. Keep the heading and links available on first paint.

### Guidance · /guidance

- Preserve the existing introduction, guest disclosure, scenario selection, optional free-text input, Show options action and actual result flow. Keep each disclosure near the action it explains.
- The current scenario buttons wrap irregularly depending on sentence length. Arrange them as aligned, left-justified choices with flexible heights and consistent padding. Prefer a single list on narrow screens. Use two columns only if the longest labels fit comfortably. Reflect actual control behavior. An immediately executed choice gets press feedback. A persistent choice gets a visible selected state.
- Present the response in a stable reading area. A small rule or heading may settle when a result arrives. Never hide the response behind a typing effect, fabricate a chat history or initiate a request on hover or viewport entry. Preserve server-supplied text, error handling and request timing.

### Find Support · /support-directory

- The current provider cards contain long blocks of equally weighted text. Give each listing a clear provider name, service description, contact group, eligibility or availability notes, and a smaller source and review area. Keep existing qualifiers beside the details they qualify. Preserve all data and original links. Do not turn “Source checked” into a claim that a provider is reachable.
- Use a spacious two-column layout only when each listing is wide enough to read. Switch to one column earlier for long labels or zoom. Keep telephone numbers, email addresses and provider links distinct and selectable. Avoid a giant clickable card around multiple links.
- Where real filters exist, show immediate selected feedback and update results without moving keyboard focus. Keep the existing sort order, result count semantics and empty states. Do not add location access, tracking or automatic contact.

### Emergency · /emergency

Keep this route immediately usable. Preserve public access, contacts, source information, availability limits, link destinations and exit controls. Give the contact action a clear touch target and keep its associated context visible. Use opaque high-contrast surfaces. No scroll reveals, decorative entrance, artificial wait, animated digits, forced confirmations or overlay before the contact list. Test link targets without placing calls.

### Awareness & Resources · /resources

Preserve the contextual explanation, research figures, source disclosures, hide and restore controls, topic accordions, learning links and financial-skills content. Keep figures static and locally contextualized. Avoid count-ups, comparison bars and rankings. Let a small disclosure icon rotate or change from plus to minus when activated. Expand content smoothly while keeping focus and native disclosure semantics. Never open a sensitive topic just because it entered the viewport. Keep external-link and verification information visible.

### Privacy & safety · /safety-privacy and related reading routes

Use clear headings and comfortable line lengths. Echo the landing page's ruled callout for a key existing note. If the content is long enough, move a small decorative indicator beside the section currently in the reading area. Keep all paragraphs fully visible. Do not store reading progress or select a topic for the visitor. Preserve existing warnings about the limits of quick exit and guest privacy.

### Product demo · /demo

Keep all four existing previews, fictional-data notice, Play preview, Show result, replay behavior and destination links. Animate the selected preview indicator across the control group, then crossfade only the preview contents. Keep the surrounding controls stationary. Use a two-by-two selector on narrow screens when labels fit, falling back to a full-width list. Adapt the preview's internal layout for phones instead of scaling an entire desktop screen into tiny text. Keep playback user-initiated. Switching previews must cancel the previous animation cleanly. Preserve the immediate result path with reduced motion. Keep demo actions fully isolated from real services.

### Auth, app home, and professional application

- Reuse the flower wordmark, compact heading and a single paper form surface. Keep existing registration, sign-in, recovery, role selection, consent and application steps wherever present. Preserve redirects, including /login?next=%2Fprofessional-application. Keep errors next to their fields. Do not replace existing authentication controls with simulated states.
- Organize the signed-in home around the actions already available for that role. Use the landing page's aligned list pattern to group related destinations. Surface account requirements and meaningful status without exposing private file names, excerpts or chat content in new places. Avoid invented analytics, welcome banners and decorative metrics.
- For professional or administrative views, keep operational density, table structure, status labels, filters, pagination and permission-sensitive actions. Carry across type, spacing and controls. Preserve actual table semantics and ensure row actions remain reachable.

### Evidence Vault, support chat, safety plan and other private tools

- Vault — Separate the existing upload area from the file list. Style drag, keyboard selection, pending, success, failure, retry and locked states only where implemented. Progress must come from real upload events. Keep file previews and sensitive metadata opaque. Never show a saved or secured state before confirmation. Preserve file input behavior, limits, encryption, lock and delete flows.
- Support chat — Keep the conversation and composer readable on a solid background. Prevent the mobile keyboard from covering the composer. Keep the scroll position when someone reads older messages. Follow the existing new-message behavior. Preserve assignment, consent, attachment handling, delivery states and sending logic. Do not create fake typing, read receipts, presence indicators or new notifications.
- Safety plan — Keep the existing checklist, edit controls and save model. A checkmark can draw once after a deliberate selection. Distinguish selection from a successful save. Preserve unsaved work and error feedback. Avoid completion pressure, celebratory effects, scores or automatic progression.
- Apply equivalent treatments to every other route found in the repository. Document any route that remains visually distinct and the functional reason.

## 8. Motion direction and engineering

Give each interaction a clear beginning and end. Use a single shared easing curve such as cubic-bezier(.22,.65,.26,1) for settling. Use faster ease-out feedback on direct input. Prefer CSS transitions, keyframes, existing animation utilities and a shared IntersectionObserver. Avoid adding an animation runtime for these effects.

| Trigger | Visible response | Target timing |
| --- | --- | --- |
| Pointer press | 1 px inward movement on ordinary buttons, release immediately | 80–110 ms |
| Hover or focus | Arrow travels 3 px or an edge deepens, keyboard ring appears immediately | 140–180 ms |
| Navigation or tab selection | Active underline travels to the new label, or crossfades if rows wrap | 180–220 ms |
| Menu or dialog | Surface settles by 4–6 px, content immediately interactive | 160–220 ms |
| Optional supporting section enters | Small heading or icon moves up 6–10 px once, or a divider draws | 220–320 ms |
| Choice or checklist item changes | Blush selection and checkmark track the real state | 140–200 ms |
| Urgent action, validation or failure | Immediate legible response with no entrance delay | 0 ms |

Implementation details

- Use hover movement only with hover-capable fine pointers. Provide equivalent focus-visible and pressed states. Keep hit areas stationary for small controls. No hover-only instructions.
- Use scroll-linked movement only for the hero art and, where useful, a reading indicator. Use a CSS scroll timeline if supported with a static fallback, or a passive scroll handler scheduled through requestAnimationFrame while the element is in view. Avoid driving framework state on every tick.
- Use an observer threshold around 0.12 for modest-sized supporting elements. Observe a small heading or accent instead of an entire tall section. Unobserve after the first reveal. Use a maximum 40–60 ms stagger across a few related accents. Do not queue dozens of animations as someone scrolls quickly.
- Render the complete underlying UI visible by default. Trigger decorative keyframes from the observer. A failed script, missing API, slow hydration, deep link or restored page must leave everything visible. Avoid a flash of the final layout followed by elements disappearing. Skip entrance effects on initial in-view content, focused targets, hash destinations and history restoration.
- Keep animation definitions local and clean up observers, animation frames, timers and listeners on unmount or route changes. Check repeated navigation, rapid toggles, development double mounting and language changes. Never animate an entire route with a key that destroys its form state.
- Prefer transform and opacity for movement. Avoid transition: all, continuously running effects, per-frame layout reads and writes, permanent will-change, scroll snapping, scroll locking for reveals, custom cursors, moving backgrounds behind text, autoplaying sensitive previews and preloaders that gate access.
- Honor prefers-reduced-motion in both CSS and JavaScript, including changes while the page is open. Remove parallax, sliding, stagger and animated reveals. Keep selected, focused, open and pending states obvious without movement. Keep native scrolling, text selection and normal back navigation intact.

## 9. Responsive layout and accessibility

- Build fluid layouts using the existing breakpoints, flexible grids, minmax(0, 1fr), min-width: 0 and wrapping actions. Let real content determine when columns collapse. Avoid fixed text heights, truncated disclosures and global overflow hiding to mask layout bugs.
- Verify 320, 390, 768, 1024, 1440 and 1920 CSS px, plus a short landscape viewport and 200% zoom. Phone layouts must work with an on-screen keyboard and safe-area insets. Use dynamic viewport units where useful. Keep sticky bars clear of focused controls and anchors.
- Check English, አማርኛ, Afaan Oromoo and ትግርኛ. Preserve locale changes and existing translation keys. Check multiline scenarios, long navigation labels, mixed-script names, emails, large text and long unbroken strings. Avoid hardcoded English, clipping of Ethiopic glyphs and duplicate mobile/desktop reading order.
- Preserve skip links, landmarks, a meaningful heading hierarchy, browser focus order and accessible names. Use visible keyboard focus, clear error associations and appropriate live announcements for asynchronous state changes. Do not announce decorative scroll changes.
- Target 44 × 44 CSS px for primary touch controls. Check WCAG AA contrast against actual composited surfaces, including the lowest-contrast scroll position beneath glass. Aim for at least 4.5:1 for normal text and 3:1 for large text and essential control indicators. Increase surface opacity or use a stronger existing token when necessary.

## 10. Verify the result and hand it back

Run the project's available lint, type, test and production build commands with its own package manager. Use existing browser tests and add targeted regression coverage for changed shared interactions where practical. Keep real services and personal data out of tests. Exercise local or test doubles for submissions, authentication, uploads, contact actions and messages. Never call a provider or send a real request just to prove a button works.

Check the following before finishing

- Compare the local landing page to its baseline. Navigate from it to Guidance and Find Support and back. Compare the wordmark, button heights, active links, heading scale, page rhythm and exit control at desktop and phone widths.
- Confirm the guest filter, account gating, sign-in return path, locale selection and quick exit behavior. Check that navigation never bypasses a protected route. Verify that the emergency contacts remain immediately available.
- Test a scenario, optional text entry, validation failure, result and retry with fictional data. Resize while typing. Check that only intended requests fire and the current state survives.
- Exercise the directory links without contacting providers, research hide/restore, disclosures, demo preview switching during playback, replay, Show result, and keyboard navigation.
- Check available protected workflows in the local test setup, including pending, error, retry, confirmation and cancel paths. If credentials or services are unavailable, inspect the code, test available components with existing fixtures, finish the accessible work and clearly label unverified runtime behavior. Never weaken access controls.
- Scroll quickly both ways, directly load an anchor, use Back and Forward, open menus, switch languages, disable motion, and test the no-blur fallback. Check for duplicate entrances, trapped focus, content jumping, overlays covering controls, hydration warnings, console errors, clipped text and horizontal page overflow. Inspect an actual browser render. Fix regressions and rerun affected checks.
- Review the final diff for accidental changes to business logic, translations, data handling, dependency locks and unrelated work. Keep the implementation in the working tree. Do not deploy or publish.

Return a concise summary with a route coverage table, shared components and tokens updated, motion added by interaction, checks run with actual results, and specific untested states or remaining blockers. Include representative before/after screenshots at 390 and 1440 px when available, using public screens or fictional fixtures only. Distinguish observed results from assumptions. Complete the code changes before writing the summary.
