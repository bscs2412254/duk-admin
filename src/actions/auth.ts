"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { SESSION_COOKIE, sessionCookieOptions, signSession, verifySession } from "@/lib/auth/session";
import { getCurrentUser, requireActor } from "@/lib/auth/current-user";
import { audit } from "@/lib/audit";
import * as authService from "@/lib/services/auth";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/dashboard";
}

export async function loginAction(input: Record<string, unknown>): Promise<ActionResult<{ redirectTo: string }>> {
  return runAction(async () => {
    const session = await authService.login(input, await clientIp());
    const store = await cookies();
    store.set(SESSION_COOKIE, await signSession(session), sessionCookieOptions());
    return { redirectTo: session.mustChangePassword ? "/change-password" : safeNext(input.next) };
  });
}

export async function changePasswordAction(input: Record<string, unknown>): Promise<ActionResult<{ redirectTo: string }>> {
  return runAction(async () => {
    const actor = await requireActor("read", { allowMustChange: true });
    const session = await authService.changePassword(actor, input);
    const store = await cookies();
    store.set(SESSION_COOKIE, await signSession(session), sessionCookieOptions());
    return { redirectTo: "/dashboard" };
  }, "Password changed successfully");
}

/** Usable directly as a <form action> (receives FormData) or called with "idle". */
export async function logoutAction(arg?: unknown): Promise<void> {
  const reason = arg === "idle" ? "idle" : undefined;
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (session) {
    const user = await getCurrentUser();
    if (user) await audit(user, "LOGOUT", "User", user.id, reason ? { reason } : undefined);
  }
  store.delete(SESSION_COOKIE);
  redirect(reason ? "/login?idle=1" : "/login");
}
