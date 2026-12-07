import { db } from "@/lib/db";
import { audit, diff } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { medicalRecordSchema } from "@/lib/validation/schemas";
import { ensurePatient } from "@/lib/services/patients";
import type { Prisma } from "@/generated/prisma/client";

const attachmentSelect = { id: true, fileName: true, mimeType: true, size: true, title: true } as const;

/** Current versions, newest first (timeline). */
export async function listRecords(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  await ensurePatient(patientId);
  return db.medicalRecord.findMany({
    where: { patientId, isCurrent: true },
    orderBy: [{ recordDate: "desc" }, { createdAt: "desc" }],
    include: { attachments: { select: attachmentSelect }, createdBy: { select: { fullName: true } } },
  });
}

/** All earlier versions of a record (follows the supersedes chain). */
export async function recordHistory(actor: Actor, recordId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  const versions = [];
  let current = await db.medicalRecord.findUnique({ where: { id: recordId }, include: { createdBy: { select: { fullName: true } } } });
  while (current) {
    versions.push(current);
    current = current.supersedesId
      ? await db.medicalRecord.findUnique({ where: { id: current.supersedesId }, include: { createdBy: { select: { fullName: true } } } })
      : null;
  }
  return versions;
}

async function resolveDoctor(data: { doctorId: string | null; doctorName: string | null; hospital: string | null }) {
  if (data.doctorId) {
    const doctor = await db.doctor.findUnique({ where: { id: data.doctorId } });
    if (!doctor) throw notFound("Doctor");
    return { doctorId: doctor.id, doctorName: doctor.name, hospital: data.hospital ?? doctor.hospital };
  }
  if (!data.doctorName) {
    throw badRequest("Please correct the highlighted fields", { doctorName: "Choose a doctor or type the doctor's name" });
  }
  return { doctorId: null, doctorName: data.doctorName, hospital: data.hospital };
}

export async function createRecord(actor: Actor, patientId: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  await ensurePatient(patientId, { forWrite: true });
  const parsed = medicalRecordSchema.parse(input);
  const doctor = await resolveDoctor(parsed);
  return db.$transaction(async (tx) => {
    const record = await tx.medicalRecord.create({
      data: { ...parsed, ...doctor, patientId, createdById: actor.id },
    });
    await audit(actor, "CREATE", "MedicalRecord", record.id, { patientId, diagnosis: record.diagnosis }, tx);
    return record;
  });
}

/** Edits never overwrite: a new version is created and the previous one is kept for history. */
export async function updateRecord(actor: Actor, recordId: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.medicalRecord.findUnique({ where: { id: recordId } });
  if (!before || !before.isCurrent) throw notFound("Medical record");
  await ensurePatient(before.patientId, { forWrite: true });
  const parsed = medicalRecordSchema.parse(input);
  const doctor = await resolveDoctor(parsed);
  return db.$transaction(async (tx) => {
    await tx.medicalRecord.update({ where: { id: recordId }, data: { isCurrent: false } });
    const next = await tx.medicalRecord.create({
      data: {
        ...parsed,
        ...doctor,
        patientId: before.patientId,
        version: before.version + 1,
        supersedesId: before.id,
        isCurrent: true,
        createdById: actor.id,
      },
    });
    // Attachments follow the current version.
    await tx.attachment.updateMany({ where: { medicalRecordId: before.id }, data: { medicalRecordId: next.id } });
    const changes = diff(before as unknown as Record<string, unknown>, { ...parsed, ...doctor } as Record<string, unknown>);
    await audit(actor, "UPDATE", "MedicalRecord", next.id, { previousVersionId: before.id, version: next.version, changes } as Prisma.InputJsonValue, tx);
    return next;
  });
}

/** Admin only. All versions are removed; their full content is preserved in the audit log. */
export async function deleteRecord(actor: Actor, recordId: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const history = await recordHistory(actor, recordId);
  if (history.length === 0) throw notFound("Medical record");
  await db.$transaction(async (tx) => {
    await tx.attachment.updateMany({ where: { medicalRecordId: { in: history.map((h) => h.id) } }, data: { medicalRecordId: null } });
    await tx.medicalRecord.deleteMany({ where: { id: { in: history.map((h) => h.id) } } });
    await audit(
      actor,
      "DELETE",
      "MedicalRecord",
      recordId,
      JSON.parse(JSON.stringify({ patientId: history[0].patientId, versions: history.map(({ createdBy: _c, ...v }) => v) })),
      tx,
    );
  });
}
