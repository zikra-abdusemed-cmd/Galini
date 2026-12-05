"use client";

import { Button } from "@/components/ui/Button";

export const DEFAULT_EXIT_URL = "https://www.wikipedia.org/";

export function quickExit(url = DEFAULT_EXIT_URL) {
  window.location.replace(url);
}

export function QuickExitButton({ url = DEFAULT_EXIT_URL }: { url?: string }) {
  return (
    <Button
      type="button"
      onClick={() => quickExit(url)}
    >
      Leave page
    </Button>
  );
}
