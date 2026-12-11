import type { topics } from "@/lib/landing/research";

const paths = {
  arrow: "M4 12h15m-6-6 6 6-6 6", external: "M6 18 18 6M8 6h10v10",
  shield: "M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4",
  book: "M12 21V6m0 0C9 3 5 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-2-1-6-2-9 1Z",
  people: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-4M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zm7 4v3",
  heart: "M20.8 5.6c-2.4-2.5-6.2-1.4-8.8 1-2.6-2.4-6.4-3.5-8.8-1C-1 10 6 16 12 21c6-5 13-11 8.8-15.4Z",
  screen: "M3 4h18v13H3zm6 17h6m-3-4v4",
  home: "M3 11 12 3l9 8M6 10v11h12V10",
  close: "m6 6 12 12M18 6 6 18",
  message: "M21 4H3v13h4v4l5-4h9z", wallet: "M3 6h17v13H3zm0 2 14-5v3m-2 5h5v4h-5z",
  health: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
} satisfies Record<string, string>;
type IconName = keyof typeof paths;
export function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
export const topicIcons = {
  physical: "shield", emotional: "message", sexual: "heart", economic: "wallet",
  control: "lock", digital: "screen", domestic: "home", evidence: "book",
  support: "people", autonomy: "heart", safety: "shield", health: "health",
} satisfies Record<(typeof topics)[number], IconName>;

