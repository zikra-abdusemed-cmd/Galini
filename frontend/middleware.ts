import { NextRequest, NextResponse } from "next/server";

const noStore = { "Cache-Control": "private, no-store" };

export async function middleware(request: NextRequest) {
  const cookie = request.headers.get("cookie");
  if (!cookie) return NextResponse.redirect(new URL("/login", request.url), { headers: noStore });

  // This is the same trusted backend target as the API rewrite. Never follow a
  // redirect with the incoming credentials or accept a client-supplied target.
  const backend = process.env.API_PROXY_TARGET || (
    process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8000"
      : ""
  );
  if (!backend) {
    return new NextResponse("API_PROXY_TARGET is not configured.", {
      status: 503,
      headers: { ...noStore, "Content-Type": "text/plain; charset=utf-8" },
    });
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
    if (session.ok && typeof (await session.json())?.data?.id === "string") {
      return NextResponse.next({ headers: noStore });
    }
  } catch {
    // A protected page is unavailable until the session can be checked.
  }
  return new NextResponse("Unable to verify your session. Please try again.", {
    status: 503,
    headers: { ...noStore, "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  matcher: ["/home/:path*", "/assistant/:path*", "/evidence/:path*", "/support/:path*", "/safety-plan/:path*", "/privacy/:path*"],
};
