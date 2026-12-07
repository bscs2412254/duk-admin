import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { AppError, forbidden, notFound } from "@/lib/errors";
import { resetPasswordSchema, userCreateSchema, userUpdateSchema } from "@/lib/validation/schemas";
import type { Prisma } from "@/generated/prisma/client";

const publicSelect = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  role: true,
  active: true,
  mustChangePassword: true,
  lockedUntil: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

function requireAdmin(actor: Actor) {
  if (!can(actor.role, "admin")) throw forbidden();
}

export async function listUsers(actor: Actor) {
  requireAdmin(actor);
  return db.user.findMany({ select: publicSelect, orderBy: [{ active: "desc" }, { fullName: "asc" }] });
}

export async function createUser(actor: Actor, input: unknown) {
  requireAdmin(actor);
  const data = userCreateSchema.parse(input);
  const clash = await db.user.findFirst({ where: { OR: [{ username: data.username }, { email: data.email }] } });
  if (clash) {
    throw new AppError(409, "Please correct the highlighted fields", clash.username === data.username ? { username: "Username already taken" } : { email: "Email already in use" });
  }
  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: data.username,
        email: data.email,
        fullName: data.fullName,
        role: data.role,
        passwordHash: await hashPassword(data.password),
        mustChangePassword: true,
      },
      select: publicSelect,
    });
    await audit(actor, "CREATE", "User", user.id, { username: user.username, role: user.role }, tx);
    return user;
  });
}

async function ensureNotLastAdmin(userId: string, nextRole: string, nextActive: boolean) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound("User");
  if (user.role === "ADMIN" && (nextRole !== "ADMIN" || !nextActive)) {
    const admins = await db.user.count({ where: { role: "ADMIN", active: true } });
    if (admins <= 1) throw new AppError(409, "There must always be at least one active admin account");
  }
  return user;
}

export async function updateUser(actor: Actor, id: string, input: unknown) {
  requireAdmin(actor);
  const data = userUpdateSchema.parse(input);
  const before = await ensureNotLastAdmin(id, data.role, data.active);
  if (data.email !== before.email && (await db.user.findUnique({ where: { email: data.email } }))) {
    throw new AppError(409, "Please correct the highlighted fields", { email: "Email already in use" });
  }
  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id }, data, select: publicSelect });
    const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) await audit(actor, "UPDATE", "User", id, changes as Prisma.InputJsonValue, tx);
    return user;
  });
}

/** Admin sets a temporary password; the user must change it at next login. Also unlocks the account. */
export async function resetUserPassword(actor: Actor, id: string, input: unknown) {
  requireAdmin(actor);
  const { password } = resetPasswordSchema.parse(input);
  const user = await db.user.findUnique({ where: { id } });
  if (!user) throw notFound("User");
  await db.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedAttempts: 0, lockedUntil: null },
  });
  await audit(actor, "PASSWORD_CHANGE", "User", id, { resetBy: actor.username });
}

export async function unlockUser(actor: Actor, id: string) {
  requireAdmin(actor);
  await db.user.update({ where: { id }, data: { failedAttempts: 0, lockedUntil: null } });
  await audit(actor, "UPDATE", "User", id, { unlocked: true });
}

export async function deleteUser(actor: Actor, id: string) {
  requireAdmin(actor);
  if (id === actor.id) throw new AppError(409, "You cannot delete your own account");
  const user = await ensureNotLastAdmin(id, "NONE", false);
  await db.$transaction(async (tx) => {
    await tx.user.delete({ where: { id } });
    await audit(actor, "DELETE", "User", id, { username: user.username, role: user.role }, tx);
  });
}
