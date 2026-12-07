import { NextResponse, type NextRequest } from "next/server";
import { login } from "@/lib/services/auth";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { errorResponse, readJson } from "@/lib/api";

/** POST /api/auth/login  { username, password } -> sets an HTTP-only session cookie. */
export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const session = await login(await readJson(req), ip);
    const res = NextResponse.json({
      user: { id: session.sub, username: session.username, role: session.role },
      mustChangePassword: session.mustChangePassword,
    });
    res.cookies.set(SESSION_COOKIE, await signSession(session), sessionCookieOptions());
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
