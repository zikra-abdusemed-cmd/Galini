// The one API client: cookies, CSRF header, and the shared error envelope.
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

let lockListener: (() => void) | null = null;
/** The auth provider registers here so ANY request answered with "locked" flips the app to the lock screen. */
export function onSessionLocked(fn: (() => void) | null) { lockListener = fn; }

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
  try {
    res = await fetch(`${API_BASE}/api/v1${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      keepalive: opts?.keepalive,
      headers: { "content-type": "application/json", "x-galini-csrf": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "We could not reach Galini. Check your connection and try again.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = json?.error;
    if (res.status === 423) lockListener?.();
    throw new ApiError(res.status, e?.code ?? "HTTP_ERROR", e?.message ?? "Something went wrong. Please try again.", e?.request_id);
  }
  return json.data as T;
}
