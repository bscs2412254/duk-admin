import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { addDays, parseDateOnly, startOfDay } from "@/lib/dates";
import { appointmentListQuerySchema, appointmentSchema, appointmentUpdateSchema } from "@/lib/validation/schemas";
import { ensurePatient } from "@/lib/services/patients";
import {
  DEFAULT_SNOOZE_MINUTES,
  GRACE_AFTER_MINUTES,
  findDueReminders,
  leadsToAcknowledge,
} from "@/lib/reminders";
import type { Prisma } from "@/generated/prisma/client";

const listInclude = {
  patient: { select: { id: true, fullName: true, patientCode: true, deletedAt: true } },
  doctor: { select: { id: true, name: true, specialty: true } },
} satisfies Prisma.AppointmentInclude;

export async function listAppointments(actor: Actor, raw: Record<string, unknown>) {
  if (!can(actor.role, "read")) throw forbidden();
  const q = appointmentListQuerySchema.parse(raw);
  const now = new Date();
  const where: Prisma.AppointmentWhereInput = { patient: { deletedAt: null } };
  if (q.status === "MISSED_PENDING") {
    // Past their time but still marked Scheduled (report §10 "missed-appointment list").
    where.status = "SCHEDULED";
    where.appointmentAt = { lt: now };
  } else if (q.status !== "ALL") {
    where.status = q.status;
  }
  if (q.from || q.to) {
    const range: Prisma.DateTimeFilter = {};
    if (q.from) range.gte = startOfDay(parseDateOnly(q.from));
    if (q.to) range.lt = startOfDay(addDays(parseDateOnly(q.to), 1));
    where.appointmentAt = { ...(where.appointmentAt as object), ...range };
  }
  if (q.doctorId) where.doctorId = q.doctorId;
  if (q.patientId) where.patientId = q.patientId;
  if (q.search) {
    where.patient = {
      deletedAt: null,
      OR: [
        { fullName: { contains: q.search, mode: "insensitive" } },
        { patientCode: { contains: q.search, mode: "insensitive" } },
      ],
    };
  }
  const [items, total] = await Promise.all([
    db.appointment.findMany({
      where,
      include: listInclude,
      orderBy: { appointmentAt: q.status === "SCHEDULED" ? "asc" : "desc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    db.appointment.count({ where }),
  ]);
  return { items, total, page: q.page, pageSize: q.pageSize };
}

/** Appointments in [from, to) for the calendar view. */
export async function appointmentsInRange(actor: Actor, from: Date, to: Date) {
  if (!can(actor.role, "read")) throw forbidden();
  return db.appointment.findMany({
    where: { appointmentAt: { gte: from, lt: to }, patient: { deletedAt: null } },
    include: listInclude,
    orderBy: { appointmentAt: "asc" },
  });
}

export async function listPatientAppointments(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  await ensurePatient(patientId);
  return db.appointment.findMany({
    where: { patientId },
    include: listInclude,
    orderBy: { appointmentAt: "desc" },
  });
}

export async function getAppointment(actor: Actor, id: string) {
  if (!can(actor.role, "read")) throw forbidden();
  const appt = await db.appointment.findUnique({ where: { id }, include: { ...listInclude, reminders: true } });
  if (!appt) throw notFound("Appointment");
  return appt;
}

async function ensureDoctor(id: string) {
  const doctor = await db.doctor.findUnique({ where: { id } });
  if (!doctor) throw badRequest("Please correct the highlighted fields", { doctorId: "Choose a valid doctor" });
  return doctor;
}

export async function createAppointment(actor: Actor, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const data = appointmentSchema.parse(input);
  await ensurePatient(data.patientId, { forWrite: true });
  await ensureDoctor(data.doctorId);
  if (data.appointmentAt.getTime() < Date.now() - 5 * 60_000) {
    throw badRequest("Please correct the highlighted fields", { appointmentAt: "New appointments must be in the future" });
  }
  return db.$transaction(async (tx) => {
    const appt = await tx.appointment.create({
      data: {
        patientId: data.patientId,
        doctorId: data.doctorId,
        appointmentAt: data.appointmentAt,
        location: data.location,
        reason: data.reason,
        remindBeforeMinutes: data.remindBeforeMinutes,
        previousAppointmentId: data.previousAppointmentId,
      },
    });
    await audit(actor, "CREATE", "Appointment", appt.id, { patientId: appt.patientId, at: appt.appointmentAt.toISOString() }, tx);
    return appt;
  });
}

export async function updateAppointment(actor: Actor, id: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.appointment.findUnique({ where: { id } });
  if (!before) throw notFound("Appointment");
  await ensurePatient(before.patientId, { forWrite: true });
  const data = appointmentUpdateSchema.parse(input);
  if (data.doctorId) await ensureDoctor(data.doctorId);
  const timeChanged = data.appointmentAt && data.appointmentAt.getTime() !== before.appointmentAt.getTime();
  const leadsChanged = data.remindBeforeMinutes && JSON.stringify(data.remindBeforeMinutes) !== JSON.stringify(before.remindBeforeMinutes);
  return db.$transaction(async (tx) => {
    const updated = await tx.appointment.update({ where: { id }, data });
    // A new time or new lead times means reminders should fire again.
    if (timeChanged || leadsChanged) await tx.appointmentReminder.deleteMany({ where: { appointmentId: id } });
    const changes = diff(before as unknown as Record<string, unknown>, data as Record<string, unknown>);
    if (Object.keys(changes).length) await audit(actor, "UPDATE", "Appointment", id, changes as Prisma.InputJsonValue, tx);
    return updated;
  });
}

/** Mark the old appointment RESCHEDULED and create a linked new one at the new time. */
export async function rescheduleAppointment(actor: Actor, id: string, input: { appointmentAt: unknown; visitNotes?: unknown }) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.appointment.findUnique({ where: { id } });
  if (!before) throw notFound("Appointment");
  const parsed = appointmentSchema.parse({
    patientId: before.patientId,
    doctorId: before.doctorId,
    appointmentAt: input.appointmentAt,
    location: before.location,
    reason: before.reason,
    remindBeforeMinutes: before.remindBeforeMinutes,
    previousAppointmentId: before.id,
  });
  return db.$transaction(async (tx) => {
    await tx.appointment.update({
      where: { id },
      data: { status: "RESCHEDULED", visitNotes: typeof input.visitNotes === "string" && input.visitNotes.trim() ? input.visitNotes.trim() : before.visitNotes },
    });
    const next = await tx.appointment.create({
      data: {
        patientId: parsed.patientId,
        doctorId: parsed.doctorId,
        appointmentAt: parsed.appointmentAt,
        location: parsed.location,
        reason: parsed.reason,
        remindBeforeMinutes: parsed.remindBeforeMinutes,
        previousAppointmentId: before.id,
      },
    });
    await audit(actor, "UPDATE", "Appointment", id, { status: { from: before.status, to: "RESCHEDULED" }, newAppointmentId: next.id }, tx);
    await audit(actor, "CREATE", "Appointment", next.id, { rescheduledFrom: id, at: next.appointmentAt.toISOString() }, tx);
    return next;
  });
}

export async function deleteAppointment(actor: Actor, id: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const appt = await db.appointment.findUnique({ where: { id } });
  if (!appt) throw notFound("Appointment");
  await db.$transaction(async (tx) => {
    await tx.appointment.delete({ where: { id } });
    await audit(actor, "DELETE", "Appointment", id, JSON.parse(JSON.stringify(appt)), tx);
  });
}

// ---------------- Reminders ----------------

/**
 * Upcoming appointments for the next `days` days plus reminders that are due right now.
 * The browser polls this every minute (report §9); no background scheduler is needed.
 */
export async function upcomingWithReminders(actor: Actor, days = 7) {
  if (!can(actor.role, "read")) throw forbidden();
  const now = new Date();
  const horizon = addDays(now, Math.min(Math.max(days, 1), 60));
  const candidates = await db.appointment.findMany({
    where: {
      status: "SCHEDULED",
      patient: { deletedAt: null },
      appointmentAt: { gte: new Date(now.getTime() - GRACE_AFTER_MINUTES * 60_000), lte: addDays(now, 31) },
    },
    include: { ...listInclude, reminders: true },
    orderBy: { appointmentAt: "asc" },
  });
  const due = findDueReminders(candidates, now);
  const byId = new Map(candidates.map((c) => [c.id, c]));
  return {
    serverTime: now.toISOString(),
    upcoming: candidates
      .filter((c) => c.appointmentAt >= now && c.appointmentAt <= horizon)
      .map(({ reminders: _r, ...c }) => c),
    due: due.map((d) => {
      const a = byId.get(d.appointmentId)!;
      return {
        appointmentId: a.id,
        minutesBefore: d.minutesBefore,
        dueAt: d.dueAt.toISOString(),
        appointmentAt: a.appointmentAt.toISOString(),
        location: a.location,
        reason: a.reason,
        patient: { id: a.patient.id, fullName: a.patient.fullName, patientCode: a.patient.patientCode },
        doctor: { name: a.doctor.name, specialty: a.doctor.specialty },
      };
    }),
  };
}

export async function acknowledgeReminder(actor: Actor, appointmentId: string, minutesBefore: number) {
  if (!can(actor.role, "read")) throw forbidden();
  const appt = await db.appointment.findUnique({ where: { id: appointmentId } });
  if (!appt) throw notFound("Appointment");
  const now = new Date();
  const leads = leadsToAcknowledge(appt.remindBeforeMinutes, minutesBefore);
  await db.$transaction(
    leads.map((m) =>
      db.appointmentReminder.upsert({
        where: { appointmentId_minutesBefore: { appointmentId, minutesBefore: m } },
        create: { appointmentId, minutesBefore: m, acknowledgedAt: now, acknowledgedBy: actor.username },
        update: { acknowledgedAt: now, acknowledgedBy: actor.username, snoozedUntil: null },
      }),
    ),
  );
}

export async function snoozeReminder(actor: Actor, appointmentId: string, minutesBefore: number, snoozeMinutes = DEFAULT_SNOOZE_MINUTES) {
  if (!can(actor.role, "read")) throw forbidden();
  const appt = await db.appointment.findUnique({ where: { id: appointmentId } });
  if (!appt) throw notFound("Appointment");
  const until = new Date(Date.now() + Math.min(Math.max(snoozeMinutes, 1), 24 * 60) * 60_000);
  await db.appointmentReminder.upsert({
    where: { appointmentId_minutesBefore: { appointmentId, minutesBefore } },
    create: { appointmentId, minutesBefore, snoozedUntil: until },
    update: { snoozedUntil: until },
  });
  return until;
}
