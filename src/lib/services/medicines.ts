import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { forbidden, notFound } from "@/lib/errors";
import { addDays, todayDateOnly } from "@/lib/dates";
import { medicineSchema } from "@/lib/validation/schemas";
import { ensurePatient } from "@/lib/services/patients";
import type { Prisma } from "@/generated/prisma/client";

/** Active = no end date, or end date today or later. */
export function activeMedicineWhere(today = todayDateOnly()): Prisma.MedicineWhereInput {
  return { OR: [{ endDate: null }, { endDate: { gte: today } }] };
}

export async function listPatientMedicines(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  await ensurePatient(patientId);
  const today = todayDateOnly();
  const all = await db.medicine.findMany({ where: { patientId }, orderBy: [{ startDate: "desc" }, { name: "asc" }] });
  const isActive = (m: (typeof all)[number]) => !m.endDate || m.endDate.getTime() >= today.getTime();
  return { active: all.filter(isActive), past: all.filter((m) => !isActive(m)) };
}

/** Centre-wide list of active medicines, with low-stock and ending-soon (refill) flags. */
export async function listActiveMedicines(actor: Actor, opts: { search?: string; filter?: "all" | "low" | "ending" } = {}) {
  if (!can(actor.role, "read")) throw forbidden();
  const today = todayDateOnly();
  const soon = addDays(today, 7);
  const where: Prisma.MedicineWhereInput = { AND: [activeMedicineWhere(today), { patient: { deletedAt: null } }] };
  if (opts.search) {
    (where.AND as Prisma.MedicineWhereInput[]).push({
      OR: [
        { name: { contains: opts.search, mode: "insensitive" } },
        { patient: { fullName: { contains: opts.search, mode: "insensitive" } } },
      ],
    });
  }
  if (opts.filter === "ending") (where.AND as Prisma.MedicineWhereInput[]).push({ endDate: { gte: today, lte: soon } });
  const items = await db.medicine.findMany({
    where,
    include: { patient: { select: { id: true, fullName: true, patientCode: true } } },
    orderBy: [{ patient: { fullName: "asc" } }, { name: "asc" }],
  });
  const shaped = items.map((m) => ({
    ...m,
    lowStock: m.quantityInStock !== null && m.lowStockThreshold !== null && m.quantityInStock <= m.lowStockThreshold,
    endingSoon: m.endDate !== null && m.endDate.getTime() <= soon.getTime(),
  }));
  return opts.filter === "low" ? shaped.filter((m) => m.lowStock) : shaped;
}

export async function medicineAlertCounts() {
  const today = todayDateOnly();
  const active = await db.medicine.findMany({
    where: { AND: [activeMedicineWhere(today), { patient: { deletedAt: null } }] },
    select: { quantityInStock: true, lowStockThreshold: true, endDate: true },
  });
  const soon = addDays(today, 7).getTime();
  return {
    active: active.length,
    lowStock: active.filter((m) => m.quantityInStock !== null && m.lowStockThreshold !== null && m.quantityInStock <= m.lowStockThreshold).length,
    endingSoon: active.filter((m) => m.endDate && m.endDate.getTime() <= soon).length,
  };
}

export async function createMedicine(actor: Actor, patientId: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  await ensurePatient(patientId, { forWrite: true });
  const data = medicineSchema.parse(input);
  return db.$transaction(async (tx) => {
    const m = await tx.medicine.create({ data: { ...data, patientId } });
    await audit(actor, "CREATE", "Medicine", m.id, { patientId, name: m.name, dose: m.dose }, tx);
    return m;
  });
}

export async function updateMedicine(actor: Actor, id: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.medicine.findUnique({ where: { id } });
  if (!before) throw notFound("Medicine");
  await ensurePatient(before.patientId, { forWrite: true });
  const data = medicineSchema.parse(input);
  return db.$transaction(async (tx) => {
    const m = await tx.medicine.update({ where: { id }, data });
    const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) await audit(actor, "UPDATE", "Medicine", id, changes as Prisma.InputJsonValue, tx);
    return m;
  });
}

export async function deleteMedicine(actor: Actor, id: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const m = await db.medicine.findUnique({ where: { id } });
  if (!m) throw notFound("Medicine");
  await db.$transaction(async (tx) => {
    await tx.medicine.delete({ where: { id } });
    await audit(actor, "DELETE", "Medicine", id, JSON.parse(JSON.stringify(m)), tx);
  });
}
