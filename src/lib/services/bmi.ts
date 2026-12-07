import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { forbidden, notFound } from "@/lib/errors";
import { assessBmi } from "@/lib/bmi";
import { bmiSchema } from "@/lib/validation/schemas";
import { ensurePatient } from "@/lib/services/patients";
import type { Prisma } from "@/generated/prisma/client";

function shape<T extends { heightCm: Prisma.Decimal; weightKg: Prisma.Decimal; bmi: Prisma.Decimal }>(r: T) {
  return { ...r, heightCm: Number(r.heightCm.toString()), weightKg: Number(r.weightKg.toString()), bmi: Number(r.bmi.toString()) };
}

export async function listBmi(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  await ensurePatient(patientId);
  const rows = await db.bmiRecord.findMany({ where: { patientId }, orderBy: { measuredOn: "asc" } });
  return rows.map(shape);
}

async function compute(patientId: string, input: unknown) {
  const data = bmiSchema.parse(input);
  const patient = await db.patient.findUnique({ where: { id: patientId }, select: { dob: true, gender: true } });
  if (!patient) throw notFound("Patient");
  const result = assessBmi({ heightCm: data.heightCm, weightKg: data.weightKg, dob: patient.dob, sex: patient.gender, measuredOn: data.measuredOn });
  return {
    measuredOn: data.measuredOn,
    heightCm: data.heightCm,
    weightKg: data.weightKg,
    notes: data.notes,
    bmi: result.bmi,
    method: result.method,
    category: result.category,
    zScore: result.zScore,
    percentile: result.percentile,
  };
}

export async function createBmi(actor: Actor, patientId: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  await ensurePatient(patientId, { forWrite: true });
  const data = await compute(patientId, input);
  return db.$transaction(async (tx) => {
    const rec = await tx.bmiRecord.create({ data: { ...data, patientId } });
    await audit(actor, "CREATE", "BmiRecord", rec.id, { patientId, bmi: data.bmi, category: data.category }, tx);
    return shape(rec);
  });
}

export async function updateBmi(actor: Actor, id: string, input: unknown) {
  if (!can(actor.role, "write")) throw forbidden();
  const before = await db.bmiRecord.findUnique({ where: { id } });
  if (!before) throw notFound("BMI record");
  await ensurePatient(before.patientId, { forWrite: true });
  const data = await compute(before.patientId, input);
  return db.$transaction(async (tx) => {
    const rec = await tx.bmiRecord.update({ where: { id }, data });
    await audit(
      actor,
      "UPDATE",
      "BmiRecord",
      id,
      { from: { heightCm: Number(before.heightCm), weightKg: Number(before.weightKg), bmi: Number(before.bmi) }, to: { heightCm: data.heightCm, weightKg: data.weightKg, bmi: data.bmi } },
      tx,
    );
    return shape(rec);
  });
}

export async function deleteBmi(actor: Actor, id: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const rec = await db.bmiRecord.findUnique({ where: { id } });
  if (!rec) throw notFound("BMI record");
  await db.$transaction(async (tx) => {
    await tx.bmiRecord.delete({ where: { id } });
    await audit(actor, "DELETE", "BmiRecord", id, JSON.parse(JSON.stringify(shape(rec))), tx);
  });
}
