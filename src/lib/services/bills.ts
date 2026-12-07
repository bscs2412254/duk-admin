import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { forbidden, notFound } from "@/lib/errors";
import { monthKey, parseDateOnly } from "@/lib/dates";
import { billSchema } from "@/lib/validation/schemas";
import { ensurePatient } from "@/lib/services/patients";
import { BILL_CATEGORIES, BILL_STATUSES, PAID_BY } from "@/lib/constants";
import type { Prisma } from "@/generated/prisma/client";

type BillRow = Prisma.BillGetPayload<{ include: { receipts: { select: { id: true; fileName: true; mimeType: true; size: true } } } }>;

export function shapeBill<T extends { amount: Prisma.Decimal }>(b: T) {
  return { ...b, amount: Number(b.amount.toString()) };
}

/** Bills of one patient with a running total and per-month totals (report §6.6). */
export async function listPatientBills(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  await ensurePatient(patientId);
  const rows: BillRow[] = await db.bill.findMany({
    where: { patientId },
    orderBy: [{ billDate: "desc" }, { createdAt: "desc" }],
    include: { receipts: { select: { id: true, fileName: true, mimeType: true, size: true } } },
  });
  const bills = rows.map(shapeBill);
  const total = bills.reduce((s, b) => s + b.amount, 0);
  const unpaid = bills.filter((b) => b.status !== "PAID").reduce((s, b) => s + b.amount, 0);
  const monthly = new Map<string, number>();
  for (const b of bills) monthly.set(monthKey(b.billDate), (monthly.get(monthKey(b.billDate)) ?? 0) + b.amount);
  return {
    bills,
    total,
    unpaid,
    monthly: [...monthly.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([month, amount]) => ({ month, amount })),
  };
}

export interface BillListFilter {
  month?: string; // YYYY-MM
  paidBy?: string;
  status?: string;
  category?: string;
  search?: string;
}

export function billWhere(f: BillListFilter): Prisma.BillWhereInput {
  const where: Prisma.BillWhereInput = { patient: { deletedAt: null } };
  if (f.month && /^\d{4}-\d{2}$/.test(f.month)) {
    const start = parseDateOnly(`${f.month}-01`);
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    where.billDate = { gte: start, lt: end };
  }
  if (f.paidBy && (PAID_BY as readonly string[]).includes(f.paidBy)) where.paidBy = f.paidBy as (typeof PAID_BY)[number];
  if (f.status && (BILL_STATUSES as readonly string[]).includes(f.status)) where.status = f.status as (typeof BILL_STATUSES)[number];
  if (f.category && (BILL_CATEGORIES as readonly string[]).includes(f.category)) where.category = f.category as (typeof BILL_CATEGORIES)[number];
  if (f.search) {
    where.OR = [
      { description: { contains: f.search, mode: "insensitive" } },
      { patient: { fullName: { contains: f.search, mode: "insensitive" } } },
      { patient: { patientCode: { contains: f.search, mode: "insensitive" } } },
    ];
  }
  return where;
}

export async function listBills(actor: Actor, f: BillListFilter, page = 1, pageSize = 20) {
  if (!can(actor.role, "read")) throw forbidden();
  const where = billWhere(f);
  const [rows, total, sum] = await Promise.all([
    db.bill.findMany({
      where,
      include: { patient: { select: { id: true, fullName: true, patientCode: true } }, receipts: { select: { id: true } } },
      orderBy: [{ billDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.bill.count({ where }),
    db.bill.aggregate({ where, _sum: { amount: true } }),
  ]);
  return { items: rows.map(shapeBill), total, page, pageSize, sum: Number(sum._sum.amount?.toString() ?? 0) };
}

export async function createBill(actor: Actor, patientId: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  await ensurePatient(patientId, { forWrite: true });
  const data = billSchema.parse(input);
  return db.$transaction(async (tx) => {
    const bill = await tx.bill.create({ data: { ...data, patientId } });
    await audit(actor, "CREATE", "Bill", bill.id, { patientId, amount: data.amount, description: data.description }, tx);
    return shapeBill(bill);
  });
}

export async function updateBill(actor: Actor, id: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.bill.findUnique({ where: { id } });
  if (!before) throw notFound("Bill");
  await ensurePatient(before.patientId, { forWrite: true });
  const data = billSchema.parse(input);
  return db.$transaction(async (tx) => {
    const bill = await tx.bill.update({ where: { id }, data });
    const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) await audit(actor, "UPDATE", "Bill", id, changes as Prisma.InputJsonValue, tx);
    return shapeBill(bill);
  });
}

export async function deleteBill(actor: Actor, id: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const bill = await db.bill.findUnique({ where: { id } });
  if (!bill) throw notFound("Bill");
  await db.$transaction(async (tx) => {
    await tx.attachment.deleteMany({ where: { billId: id } });
    await tx.bill.delete({ where: { id } });
    await audit(actor, "DELETE", "Bill", id, JSON.parse(JSON.stringify(shapeBill(bill))), tx);
  });
}
