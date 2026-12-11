import type { DetailedHTMLProps, HTMLAttributes } from "react";

// <mini-me> is a custom element defined by /public/vendor/mini-me.js.
type MiniMeAttributes = { name?: string; tagline?: string; look?: string; lines?: string; "ui-copy"?: string; size?: string; static?: boolean };

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "mini-me": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & MiniMeAttributes;
    }
  }
}
