import { notifySessionLocked } from "./api/client";

export type ApiError = {
  code: string;
  message: string;
  request_id?: string;
};

export class ApiClientError extends Error {
  status: number;
  body: ApiError;

  constructor(status: number, body: ApiError) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((part) => part.trim());
  const match = parts.find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

export async function apiResponse(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const method = (init.method || "GET").toUpperCase();
  if (!(init.body instanceof FormData) && !headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (init.credentials !== "omit" && method !== "GET" && method !== "HEAD") {
    const csrf = readCookie("galini_csrf");
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }
  headers.set("X-Request-Id", crypto.randomUUID());

  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers,
  });

  if (!response.ok) {
    if (response.status === 423) notifySessionLocked();
    const json = await response.json().catch(() => null);
    const error: ApiError = json?.error ?? {
      code: "REQUEST_FAILED",
      message: "Please try again.",
    };
    throw new ApiClientError(response.status, error);
  }
  return response;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiResponse(path, init);
  return await response.json().catch(() => null) as T;
}
