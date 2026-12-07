import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/auth/password";
import { AppError } from "@/lib/errors";
import { changePasswordSchema, loginSchema } from "@/lib/validation/schemas";
import type { Actor } from "@/lib/auth/current-user";
import type { SessionPayload } from "@/lib/auth/session";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;

const GENERIC_LOGIN_ERROR = "Incorrect username or password";

/**
 * Verify credentials (report §5): bcrypt hash comparison, account lock for LOCK_MINUTES
 * after MAX_FAILED_ATTEMPTS failures, and an audit entry for every attempt.
 */
export async function login(input: unknown, ip: string | null): Promise<SessionPayload> {
  const { username, password } = loginSchema.parse(input);
  const key = username.trim().toLowerCase();
  const user = await db.user.findFirst({ where: { OR: [{ username: key }, { email: key }] } });

  if (!user || !user.active) {
    await burnPasswordCheck(password);
    await audit(null, "LOGIN_FAILED", "User", user?.id ?? null, { username: key, reason: user ? "inactive" : "unknown user" });
    throw new AppError(401, GENERIC_LOGIN_ERROR);
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    const mins = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000);
    throw new AppError(423, `Account locked after too many failed attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`);
  }

  const ok = await verifyPassword(password, user.passwordHash);
  const actor = { id: user.id, username: user.username, ip };
  if (!ok) {
    // Lock expired? Start counting again from zero.
    const attempts = (user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedAttempts) + 1;
    const lock = attempts >= MAX_FAILED_ATTEMPTS;
    await db.user.update({
      where: { id: user.id },
      data: { failedAttempts: lock ? 0 : attempts, lockedUntil: lock ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null },
    });
    await audit(actor, "LOGIN_FAILED", "User", user.id, { attempts, locked: lock });
    if (lock) throw new AppError(423, `Too many failed attempts. The account is locked for ${LOCK_MINUTES} minutes.`);
    const left = MAX_FAILED_ATTEMPTS - attempts;
    throw new AppError(401, `${GENERIC_LOGIN_ERROR}. ${left} attempt${left === 1 ? "" : "s"} left before the account is locked.`);
  }

  await db.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: now } });
  await audit(actor, "LOGIN", "User", user.id);
  return { sub: user.id, username: user.username, role: user.role, mustChangePassword: user.mustChangePassword };
}

export async function changePassword(actor: Actor, input: unknown): Promise<SessionPayload> {
  const data = changePasswordSchema.parse(input);
  const user = await db.user.findUnique({ where: { id: actor.id } });
  if (!user) throw new AppError(401, "Please log in again");
  if (!(await verifyPassword(data.currentPassword, user.passwordHash))) {
    throw new AppError(400, "Please correct the highlighted fields", { currentPassword: "Current password is incorrect" });
  }
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(data.newPassword), mustChangePassword: false },
  });
  await audit(actor, "PASSWORD_CHANGE", "User", user.id);
  return { sub: user.id, username: user.username, role: user.role, mustChangePassword: false };
}
