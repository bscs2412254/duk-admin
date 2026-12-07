import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

/** POST /api/auth/logout */
export async function POST() {
  const user = await getCurrentUser();
  if (user) await audit(user, "LOGOUT", "User", user.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
