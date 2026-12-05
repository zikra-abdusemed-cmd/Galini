# Galini design system

Galini is a privacy-first digital protection workspace for women experiencing technology-facilitated gender-based violence. The interface should feel calm, discreet, and practical. Use concise, conditional language so people can decide which options are safe for them. Keep data-storage and safety disclosures close to the relevant action.

## Color and typography

The runtime source is `frontend/styles/tokens.css`. The Tailwind configuration maps semantic utilities to those variables. Use the semantic utilities for new work. Older pink and beige utilities temporarily reference the same palette for pages awaiting Phase 4.

| Role | Color |
| --- | --- |
| Canvas | Warm ivory `#FAF7F4` |
| Primary and secondary surfaces | White `#FFFFFF` and warm neutral `#F5EFEB` |
| Primary and secondary text | Ink `#332A32` and muted ink `#635660` |
| Brand and selected surface | Plum `#63435C` and mauve `#F0E7ED` |
| Divider and control outline | `#DED3D9` and `#8E7D87` |
| Focus | `#69425F` with a 2px outline and 2px offset |
| Success, warning, error | `#476653`, `#74531C`, and `#A53142`, supported by tinted surfaces and text labels |

Normal text targets at least 4.5:1. Meaningful control boundaries and focus indicators target at least 3:1 against adjacent surfaces. Tested token pairs include body on ivory (12.96:1), muted text on ivory (6.49:1), white on plum (8.44:1), white on danger (6.74:1), and the control outline against white (3.86:1). Use the divider for visual separation. Use the stronger control outline to identify fields.

Use system fonts with bundled Noto Sans Ethiopic at 400 and 600. Prefer Noto Sans Ethiopic for Amharic and preserve application language metadata. Use 16px form text, 14px secondary copy with comfortable line height, 18px section headings, and 24–30px semibold page headings. Avoid externally hosted fonts, logos, and assets.

## Layout and shared controls

- Use Tailwind's 4px spacing scale. Give the page 16px mobile gutters, increasing to 24px at `sm` and 32px on desktop. Use 8px control and 12px panel radii. Keep panels flat unless elevation identifies a native modal.
- Use a 44px minimum height for main controls, nav links, dialog close, and language controls. The checkbox label provides a full-size click target. Leave keyboard focus visible and retain native semantics for forms and dialogs.
- Prefer one primary page action per task. Use plum for primary actions and red for destructive actions, with hover, active, and disabled states. Keep Quick Exit visible in the shared header.
- Use text and hierarchy alongside color for selected, warning, success, and error states. Keep loading and empty states close to the affected content. Use the native dialog for modal keyboard behavior and a unique accessible title for each dialog.
- Show all six destinations directly. Use a three-column grid on phones, a six-column row from 640px, and a left navigation rail from 1024px. The content skip link and current-page marker support keyboard and assistive technology navigation.
- Keep motion limited to control state transitions. The global reduced-motion rule suppresses transitions and animations for users who request it.

## Page pattern

Start with a clear page title and necessary instructions. Use flat sections and dividers for secondary information. Guidance is the reference implementation for readable questions, answers, disclosures, and action hierarchy. Keep brand marks restrained. Preserve the visibility and wording of privacy safeguards and avoid decorative imagery, alarmist styling, and marketing layouts.

Check at 375, 390, 768, 1024, and 1440px in English and Amharic. Verify keyboard focus, modal Escape and focus return, active navigation, and Quick Exit availability with synthetic data.
