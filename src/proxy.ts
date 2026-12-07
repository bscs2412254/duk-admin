import { NextResponse, type NextRequest } from "next/server";
import { BACKGROUND_HEADER, SESSION_COOKIE, sessionCookieOptions, signSession, verifySession } from "@/lib/auth/session";

/**
 * Optimistic auth gate (the real checks run again on the server for every page, action and API call):
 *  - no valid session -> /login (pages) or 401 JSON (API)
 *  - password change required -> /change-password
 *  - sliding idle timeout: user activity re-issues the token; background polling does not.
 */
const PUBLIC_PATHS = ["/login", "/api/auth/login"];

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p);
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (!session) {
    if (isPublic) return NextResponse.next();
    if (isApi) return NextResponse.json({ error: "Please log in" }, { status: 401 });
    const url = new URL("/login", req.url);
    if (pathname !== "/" && pathname !== "/dashboard") url.searchParams.set("next", pathname + search);
    const hadSession = req.cookies.has(SESSION_COOKIE);
    if (hadSession) url.searchParams.set("expired", "1");
    const res = NextResponse.redirect(url);
    if (hadSession) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  if (pathname === "/login") return NextResponse.redirect(new URL("/dashboard", req.url));

  const passwordPaths = pathname.startsWith("/change-password") || pathname.startsWith("/api/auth/");
  if (session.mustChangePassword && !passwordPaths) {
    if (isApi) return NextResponse.json({ error: "You must change your password first" }, { status: 403 });
    return NextResponse.redirect(new URL("/change-password", req.url));
  }

  const res = NextResponse.next();
  const isBackground = req.headers.get(BACKGROUND_HEADER) === "1";
  const ageSeconds = Date.now() / 1000 - session.iat;
  if (!isBackground && ageSeconds > 30) {
    const token = await signSession(session);
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)"],
};
