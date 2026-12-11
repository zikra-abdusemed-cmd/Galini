// Keep browser requests same-origin. Next.js proxies /api/* to the backend,
// which keeps auth cookies on the frontend origin in local and deployed setups.

import { readCookie } from "@/lib/api";

let lockListener: (() => void) | null = null;
/** The auth provider registers here so ANY request answered with "locked" flips the app to the lock screen. */
export function onSessionLocked(fn: (() => void) | null) { lockListener = fn; }
export function notifySessionLocked() { lockListener?.(); }

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public requestId?: string,
  ) {
    super(message);
  }
}

export async function api<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown, opts?: { keepalive?: boolean }): Promise<T> {
  let res: Response;
  const headers = new Headers({ "content-type": "application/json" });
  const csrf = readCookie("galini_csrf");
  if (method !== "GET" && csrf) headers.set("x-galini-csrf", csrf);
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      keepalive: opts?.keepalive,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "We could not reach Galini. Check your connection and try again.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = json?.error;
    if (res.status === 423) notifySessionLocked();
    throw new ApiError(res.status, e?.code ?? "HTTP_ERROR", e?.message ?? "Something went wrong. Please try again.", e?.request_id);
  }
  return json.data as T;
}
