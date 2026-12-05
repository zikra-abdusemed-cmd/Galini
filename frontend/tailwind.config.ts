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
        ink: c("text"),
        text: c("text"), // alias: components use both text-ink and text-text
        border: c("border"), // alias of "line"
        muted: c("text-muted"),
        line: c("border"),
        pink: { 50: c("pink-50"), 100: c("pink-100"), 200: c("pink-200"), 400: c("pink-400"), 600: c("pink-600"), 700: c("pink-700") },
        beige: { 50: c("beige-50"), 100: c("beige-100"), 300: c("beige-300") },
        success: c("success"),
        warning: c("warning"),
        danger: c("danger"),
      },
      borderRadius: { card: "1rem", bubble: "1.125rem" },
      boxShadow: {
        soft: "0 1px 2px rgba(52,43,45,.06), 0 4px 16px rgba(52,43,45,.04)",
        card: "0 1px 2px rgba(52,43,45,.05)",
      },
      fontFamily: {
        // System stack on purpose: no third-party font requests that could leak that someone visited Galini.
        // Headings: a locally installed book serif gives Galini a calm, editorial voice without web-font requests.
        display: ["Iowan Old Style", "Palatino Linotype", "Palatino", "Charter", "Georgia", "Noto Sans Ethiopic", "serif"],
        sans: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Noto Sans", "Noto Sans Ethiopic", "Abyssinica SIL", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
