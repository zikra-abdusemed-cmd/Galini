"use client";

export const DEFAULT_EXIT_URL = "https://www.wikipedia.org/";

export function quickExit(url = DEFAULT_EXIT_URL) {
  window.location.replace(url);
}

export function QuickExitButton({ url = DEFAULT_EXIT_URL }: { url?: string }) {
  return (
    <button
      type="button"
      onClick={() => quickExit(url)}
      className="min-h-11 cursor-pointer rounded-full border border-beige-300 bg-beige-50 px-4 text-sm font-medium text-text transition-colors duration-200 hover:bg-beige-100"
    >
      Leave page
    </button>
  );
}
