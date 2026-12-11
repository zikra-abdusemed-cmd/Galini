import type { DetailedHTMLProps, HTMLAttributes } from "react";

// <mini-me> is a custom element defined by /public/vendor/mini-me.js.
type MiniMeAttributes = { name?: string; tagline?: string; look?: string; lines?: string; "ui-copy"?: string; size?: string; static?: boolean };

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "mini-me": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & MiniMeAttributes;
    }
  }
}
