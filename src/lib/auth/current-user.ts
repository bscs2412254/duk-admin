import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { can, type Permission } from "@/lib/permissions";
import type { RoleName } from "@/lib/constants";
import { forbidden, unauthorized } from "@/lib/errors";

/** The authenticated user performing an action (passed to every service call). */
export interface Actor {
  id: string;
  username: string;
  fullName: string;
  role: RoleName;
  mustChangePassword: boolean;
  ip?: string | null;
}

/**
 * Resolve the current user from the session cookie and re-check the database on every request,
 * so a deactivated or locked account loses access immediately.
 */
export const getCurrentUser = cache(async (): Promise<Actor | null> => {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.sub },
    select: { id: true, username: true, fullName: true, role: true, active: true, mustChangePassword: true },
  });
  if (!user || !user.active) return null;
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    ip,
  };
});

/** For pages: redirect to /login when signed out, or to /change-password when a change is required. */
export async function requireUser(permission: Permission = "read"): Promise<Actor> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");
  if (!can(user.role, permission)) redirect("/dashboard?denied=1");
  return user;
}

/** For server actions and API routes: throw 401/403 instead of redirecting. */
export async function requireActor(permission: Permission = "read", opts: { allowMustChange?: boolean } = {}): Promise<Actor> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (user.mustChangePassword && !opts.allowMustChange) throw forbidden("You must change your password first");
  if (!can(user.role, permission)) throw forbidden();
  return user;
}
