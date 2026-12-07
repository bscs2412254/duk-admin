import { db } from "@/lib/db";
import type { AuditAction, Prisma } from "@/generated/prisma/client";

export interface AuditActor {
  id: string;
  username: string;
  ip?: string | null;
}

/** Write one row to the audit log: who did what, to which record, and when. */
export async function audit(
  actor: AuditActor | null,
  action: AuditAction,
  entity: string,
  entityId?: string | null,
  details?: Prisma.InputJsonValue,
  tx: Pick<typeof db, "auditLog"> = db,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: actor?.id ?? null,
      username: actor?.username ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      details: details ?? undefined,
      ipAddress: actor?.ip ?? null,
    },
  });
}

/** Return only the fields whose values differ, for compact update logs. */
export function diff(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of Object.keys(after)) {
    const a = normalise(before[key]);
    const b = normalise(after[key]);
    if (JSON.stringify(a) !== JSON.stringify(b)) out[key] = { from: a ?? null, to: b ?? null };
  }
  return out;
}

function normalise(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString();
  if (v && typeof v === "object" && "toFixed" in v) return Number(v.toString());
  return v;
}
