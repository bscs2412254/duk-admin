import { NextResponse, type NextRequest } from "next/server";
import { requireActor } from "@/lib/auth/current-user";
import { changePassword } from "@/lib/services/auth";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { errorResponse, readJson } from "@/lib/api";

/** POST /api/auth/change-password  { currentPassword, newPassword, confirmPassword } */
export async function POST(req: NextRequest) {
  try {
    const actor = await requireActor("read", { allowMustChange: true });
    const session = await changePassword(actor, await readJson(req));
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, await signSession(session), sessionCookieOptions());
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
