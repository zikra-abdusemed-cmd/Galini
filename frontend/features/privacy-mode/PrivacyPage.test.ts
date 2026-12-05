import { afterEach, expect, it, vi } from "vitest";
import RoutedPrivacyPage from "@/app/(app)/privacy/page";
import { privacyApi } from "@/lib/api/privacy";
import { PrivacyPage } from "./PrivacyPage";

afterEach(() => { vi.unstubAllGlobals(); });

it("routes Privacy to the existing settings UI and reads the supported settings contract", async () => {
  const settings = { pin_set: true, idle_lock_minutes: 5, locked_out_seconds: 0 };
  const fetch = vi.fn().mockResolvedValue(Response.json({ data: settings }));
  vi.stubGlobal("fetch", fetch);
  expect(RoutedPrivacyPage).toBe(PrivacyPage);
  await expect(privacyApi.settings()).resolves.toEqual(settings);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith("/api/v1/privacy/settings", expect.objectContaining({
    method: "GET", credentials: "include", cache: "no-store",
  }));
});
