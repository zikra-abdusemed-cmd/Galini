import { NextRequest, NextResponse } from "next/server";
import { am } from "@/lib/i18n/am";
import { en } from "@/lib/i18n/en";
import { om } from "@/lib/i18n/om";
import { ti } from "@/lib/i18n/ti";
import { LANGUAGE_COOKIE, preferredLanguage } from "@/lib/i18n/preference";

const noStore = { "Cache-Control": "private, no-store" };

const DASHBOARD_ROLES: ReadonlyArray<readonly [string, string]> = [
  ["/lawyer/dashboard", "lawyer"],
  ["/psychologist/dashboard", "psychologist"],
  ["/counsellor/dashboard", "counselor"],
];

function sessionUnavailable(request: NextRequest) {
  const browserLanguage = request.headers.get("accept-language")?.split(/[,;]/)[0];
  const lang = preferredLanguage(request.cookies.get(LANGUAGE_COOKIE)?.value ?? null, browserLanguage);
  const dictionary = { en, am, om, ti }[lang];
  return new NextResponse(
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Galini</title></head><body><main><h1>${dictionary["ui.sessionUnavailable"]}</h1><a href="/">${dictionary["nav.home"]}</a></main></body></html>`,
    { status: 503, headers: { ...noStore, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'" } },
  );
}

export async function middleware(request: NextRequest) {
  if (!request.cookies.get("galini_session")?.value) {
    return NextResponse.redirect(new URL("/login", request.url), { headers: noStore });
  }
  const cookie = request.headers.get("cookie") ?? "";

  // This is the same trusted backend target as the API rewrite. Never follow a
  // redirect with the incoming credentials or accept a client-supplied target.
  const backend = process.env.API_PROXY_TARGET || (
    process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8000"
      : ""
  );
  if (!backend) {
    return sessionUnavailable(request);
  }
  try {
    const session = await fetch(new URL("/api/v1/auth/me", backend), {
      headers: { cookie },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (session.status === 401) {
      return NextResponse.redirect(new URL("/login", request.url), { headers: noStore });
    }
    if (session.ok) {
      const account = (await session.json())?.data;
      if (typeof account?.id === "string") {
        const page = request.nextUrl.pathname;
        const dashboardRole = DASHBOARD_ROLES.find(([prefix]) => page === prefix || page.startsWith(`${prefix}/`))?.[1];
        if (((page === "/admin" || page.startsWith("/admin/")) && (account.role !== "admin" || account.is_demo)) ||
            (page.startsWith("/professional-application") && account.is_demo) ||
            (dashboardRole !== undefined && account.role !== dashboardRole)) {
          return NextResponse.redirect(new URL("/home", request.url), { headers: noStore });
        }
        return NextResponse.next({ headers: noStore });
      }
    }
  } catch {
    // A protected page is unavailable until the session can be checked.
  }
  return sessionUnavailable(request);
}

export const config = {
  matcher: ["/home/:path*", "/assistant/:path*", "/evidence/:path*", "/support/:path*", "/safety-plan/:path*", "/privacy/:path*",
    "/lawyer/dashboard/:path*", "/psychologist/dashboard/:path*", "/counsellor/dashboard/:path*",
    "/professional-application/:path*", "/admin/:path*"],
};
