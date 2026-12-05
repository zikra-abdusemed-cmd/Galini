import type { Config } from "tailwindcss";

// Colors come from CSS variables in styles/tokens.css so there is ONE palette for every module.
const c = (name: string) => `var(--color-${name})`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./features/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: c("background"),
        surface: c("surface"),
        "surface-subtle": c("surface-subtle"),
        ink: c("text"),
        text: c("text"),
        muted: c("text-muted"),
        line: c("border"),
        border: c("border"),
        control: c("control"),
        brand: c("brand"),
        "brand-hover": c("brand-hover"),
        "brand-active": c("brand-active"),
        "brand-soft": c("brand-soft"),
        "brand-line": c("brand-line"),
        "on-action": c("on-action"),
        disabled: c("disabled"),
        "disabled-ink": c("disabled-text"),
        success: c("success"),
        "success-soft": c("success-soft"),
        warning: c("warning"),
        "warning-soft": c("warning-soft"),
        danger: c("danger"),
        "danger-hover": c("danger-hover"),
        "danger-active": c("danger-active"),
        "danger-soft": c("danger-soft"),
        // Compatibility utilities for views scheduled for Phase 4.
        pink: { 50: c("brand-soft"), 100: c("brand-soft"), 200: c("brand-line"), 400: c("control"), 600: c("brand"), 700: c("brand-hover") },
        beige: { 50: c("background"), 100: c("surface-subtle"), 300: c("border") },
      },
      spacing: { gutter: "var(--space-gutter)", control: "var(--size-control)" },
      borderRadius: { control: "var(--radius-control)", card: "var(--radius-panel)", bubble: "var(--radius-bubble)" },
      boxShadow: { soft: "var(--shadow-dialog)" },
      fontFamily: {
        sans: ["var(--font-ui)"],
        display: ["var(--font-ui)"],
      },
    },
  },
  plugins: [],
};
export default config;
