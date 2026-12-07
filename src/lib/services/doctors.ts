import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { AppError, forbidden, notFound } from "@/lib/errors";
import { doctorSchema } from "@/lib/validation/schemas";
import type { Prisma } from "@/generated/prisma/client";

export async function listDoctors(actor: Actor, opts: { search?: string; includeInactive?: boolean } = {}) {
  if (!can(actor.role, "read")) throw forbidden();
  const where: Prisma.DoctorWhereInput = {};
  if (!opts.includeInactive) where.active = true;
  if (opts.search) {
    where.OR = [
      { name: { contains: opts.search, mode: "insensitive" } },
      { specialty: { contains: opts.search, mode: "insensitive" } },
      { hospital: { contains: opts.search, mode: "insensitive" } },
    ];
  }
  return db.doctor.findMany({
    where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: { _count: { select: { appointments: true } } },
  });
}

export async function doctorOptions() {
  return db.doctor.findMany({
    where: { active: true },
    select: { id: true, name: true, specialty: true, hospital: true },
    orderBy: { name: "asc" },
  });
}

export async function createDoctor(actor: Actor, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const data = doctorSchema.parse(input);
  return db.$transaction(async (tx) => {
    const doctor = await tx.doctor.create({ data });
    await audit(actor, "CREATE", "Doctor", doctor.id, { name: doctor.name }, tx);
    return doctor;
  });
}

export async function updateDoctor(actor: Actor, id: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.doctor.findUnique({ where: { id } });
  if (!before) throw notFound("Doctor");
  const data = doctorSchema.parse(input);
  return db.$transaction(async (tx) => {
    const doctor = await tx.doctor.update({ where: { id }, data });
    const changes = diff(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>);
    if (Object.keys(changes).length) await audit(actor, "UPDATE", "Doctor", id, changes as Prisma.InputJsonValue, tx);
    return doctor;
  });
}

export async function deleteDoctor(actor: Actor, id: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const doctor = await db.doctor.findUnique({ where: { id }, include: { _count: { select: { appointments: true } } } });
  if (!doctor) throw notFound("Doctor");
  if (doctor._count.appointments > 0) {
    throw new AppError(409, "This doctor has appointments on record. Mark the doctor as inactive instead of deleting.");
  }
  await db.$transaction(async (tx) => {
    await tx.doctor.delete({ where: { id } });
    await audit(actor, "DELETE", "Doctor", id, { name: doctor.name, specialty: doctor.specialty, hospital: doctor.hospital }, tx);
  });
}
