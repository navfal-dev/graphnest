import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/components/safe-next";
import { SIGNED_IN_COOKIE } from "@/components/signed-in";

// Optimistic check only: a cookie exists. Route handlers validate the session for real.
export function proxy(request: NextRequest) {
  const signedIn = Boolean(getSessionCookie(request));
  const res = route(request, signedIn);
  if (signedIn && !request.cookies.has(SIGNED_IN_COOKIE)) res.cookies.set(SIGNED_IN_COOKIE, "1", { sameSite: "lax" });
  if (!signedIn && request.cookies.has(SIGNED_IN_COOKIE)) res.cookies.delete(SIGNED_IN_COOKIE);
  return res;
}

function route(request: NextRequest, signedIn: boolean) {
  const { pathname, search, searchParams } = request.nextUrl;
  if (signedIn && pathname === "/signup") return NextResponse.redirect(new URL(safeNext(searchParams.get("next")), request.url));
  if (!signedIn && /^\/app(\/|$)/.test(pathname)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/app/:path*", "/try/:path*", "/signup", "/login", "/", "/about", "/pricing", "/privacy", "/terms"] };
