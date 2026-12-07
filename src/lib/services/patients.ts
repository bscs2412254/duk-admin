import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { forbidden, notFound } from "@/lib/errors";
import { patientCodeFromSeq } from "@/lib/format";
import { patientListQuerySchema, patientSchema, type PatientListQuery } from "@/lib/validation/schemas";
import type { Prisma } from "@/generated/prisma/client";

function assert(actor: Actor, permission: "read" | "write" | "delete") {
  if (!can(actor.role, permission)) throw forbidden();
}

/** Throws 404 unless the patient exists; writes are refused for soft-deleted patients. */
export async function ensurePatient(id: string, opts: { forWrite?: boolean } = {}) {
  const p = await db.patient.findUnique({ where: { id }, select: { id: true, fullName: true, patientCode: true, deletedAt: true } });
  if (!p) throw notFound("Patient");
  if (opts.forWrite && p.deletedAt) throw forbidden("This patient has been deleted. Restore the patient first.");
  return p;
}

export async function listPatients(actor: Actor, rawQuery: Partial<Record<keyof PatientListQuery, unknown>>) {
  assert(actor, "read");
  const q = patientListQuerySchema.parse(rawQuery);
  const where: Prisma.PatientWhereInput = {};
  if (q.status === "ACTIVE") Object.assign(where, { status: "ACTIVE", deletedAt: null });
  if (q.status === "INACTIVE") where.status = "INACTIVE";
  if (q.condition) where.conditionCategory = q.condition;
  if (q.doctorId) where.appointments = { some: { doctorId: q.doctorId } };
  if (q.search) {
    const digits = q.search.replace(/\D/g, "");
    where.OR = [
      { fullName: { contains: q.search, mode: "insensitive" } },
      { patientCode: { contains: q.search, mode: "insensitive" } },
      { guardianName: { contains: q.search, mode: "insensitive" } },
      ...(digits.length >= 3 ? [{ guardianPhone: { contains: digits } }] : []),
    ];
  }

  const now = new Date();
  const select = {
    id: true,
    patientCode: true,
    fullName: true,
    dob: true,
    gender: true,
    admissionDate: true,
    guardianName: true,
    guardianPhone: true,
    conditionCategory: true,
    status: true,
    deletedAt: true,
    appointments: {
      where: { status: "SCHEDULED" as const, appointmentAt: { gte: now } },
      orderBy: { appointmentAt: "asc" as const },
      take: 1,
      select: { id: true, appointmentAt: true, doctor: { select: { name: true } } },
    },
  } satisfies Prisma.PatientSelect;

  const total = await db.patient.count({ where });

  if (q.sort === "nextAppointment") {
    // Sorting by a related minimum is not expressible in Prisma; the patient list of a
    // single centre is small, so sort the filtered set in memory and paginate after.
    const all = await db.patient.findMany({ where, select });
    const t = (p: (typeof all)[number]) => p.appointments[0]?.appointmentAt.getTime() ?? Number.POSITIVE_INFINITY;
    all.sort((a, b) => (q.order === "asc" ? t(a) - t(b) : t(b) - t(a)));
    const items = all.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);
    return { items: items.map(shapeListItem), total, page: q.page, pageSize: q.pageSize };
  }

  const orderBy: Prisma.PatientOrderByWithRelationInput =
    q.sort === "code" ? { seq: q.order } : q.sort === "admissionDate" ? { admissionDate: q.order } : { fullName: q.order };
  const items = await db.patient.findMany({
    where,
    select,
    orderBy,
    skip: (q.page - 1) * q.pageSize,
    take: q.pageSize,
  });
  return { items: items.map(shapeListItem), total, page: q.page, pageSize: q.pageSize };
}

function shapeListItem<T extends { appointments: { id: string; appointmentAt: Date; doctor: { name: string } }[] }>(p: T) {
  const { appointments, ...rest } = p;
  const next = appointments[0];
  return { ...rest, nextAppointment: next ? { id: next.id, at: next.appointmentAt, doctor: next.doctor.name } : null };
}

export async function getPatient(actor: Actor, id: string) {
  assert(actor, "read");
  const patient = await db.patient.findUnique({
    where: { id },
    include: {
      _count: { select: { medicalRecords: { where: { isCurrent: true } }, appointments: true, medicines: true, bills: true, bmiRecords: true, attachments: true } },
      attachments: { where: { kind: "PHOTO" }, orderBy: { createdAt: "desc" }, take: 1, select: { id: true } },
    },
  });
  if (!patient) throw notFound("Patient");
  const { attachments, ...rest } = patient;
  return { ...rest, photoId: attachments[0]?.id ?? null };
}

export async function createPatient(actor: Actor, input: unknown) {
  assert(actor, "write");
  const data = patientSchema.parse(input);
  const patient = await db.$transaction(async (tx) => {
    const created = await tx.patient.create({ data: { ...data, patientCode: `TMP-${crypto.randomUUID()}` } });
    const updated = await tx.patient.update({
      where: { id: created.id },
      data: { patientCode: patientCodeFromSeq(created.seq) },
    });
    await audit(actor, "CREATE", "Patient", updated.id, { patientCode: updated.patientCode, fullName: updated.fullName }, tx);
    return updated;
  });
  return patient;
}

export async function updatePatient(actor: Actor, id: string, input: unknown) {
  assert(actor, "write");
  const before = await db.patient.findUnique({ where: { id } });
  if (!before) throw notFound("Patient");
  if (before.deletedAt) throw forbidden("This patient has been deleted. Restore the patient first.");
  const data = patientSchema.parse(input);
  return db.$transaction(async (tx) => {
    const updated = await tx.patient.update({ where: { id }, data });
    const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) await audit(actor, "UPDATE", "Patient", id, changes as Prisma.InputJsonValue, tx);
    return updated;
  });
}

/** Soft delete (report §8): the patient is marked inactive and hidden; history is never lost. */
export async function deletePatient(actor: Actor, id: string) {
  assert(actor, "delete");
  const p = await ensurePatient(id);
  if (p.deletedAt) return;
  await db.$transaction(async (tx) => {
    await tx.patient.update({ where: { id }, data: { deletedAt: new Date(), status: "INACTIVE" } });
    await audit(actor, "DELETE", "Patient", id, { patientCode: p.patientCode, fullName: p.fullName, soft: true }, tx);
  });
}

export async function restorePatient(actor: Actor, id: string) {
  assert(actor, "delete");
  const p = await ensurePatient(id);
  await db.$transaction(async (tx) => {
    await tx.patient.update({ where: { id }, data: { deletedAt: null, status: "ACTIVE" } });
    await audit(actor, "RESTORE", "Patient", id, { patientCode: p.patientCode }, tx);
  });
}

export async function patientOptions() {
  return db.patient.findMany({
    where: { deletedAt: null, status: "ACTIVE" },
    select: { id: true, fullName: true, patientCode: true },
    orderBy: { fullName: "asc" },
  });
}

export async function conditionOptions(): Promise<string[]> {
  const rows = await db.patient.findMany({ distinct: ["conditionCategory"], select: { conditionCategory: true }, orderBy: { conditionCategory: "asc" } });
  return rows.map((r) => r.conditionCategory);
}
