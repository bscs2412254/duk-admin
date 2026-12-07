"use server";

import { requireActor } from "@/lib/auth/current-user";
import { runAction } from "@/lib/action-result";
import * as patients from "@/lib/services/patients";

export async function createPatientAction(input: Record<string, unknown>) {
  return runAction(async () => {
    const actor = await requireActor("write");
    const p = await patients.createPatient(actor, input);
    return { id: p.id, patientCode: p.patientCode };
  }, "Patient added");
}

export async function updatePatientAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const actor = await requireActor("write");
    const p = await patients.updatePatient(actor, id, input);
    return { id: p.id };
  }, "Patient details updated");
}

export async function deletePatientAction(id: string) {
  return runAction(async () => {
    const actor = await requireActor("delete");
    await patients.deletePatient(actor, id);
  }, "Patient moved to inactive (soft delete). History is kept.");
}

export async function restorePatientAction(id: string) {
  return runAction(async () => {
    const actor = await requireActor("delete");
    await patients.restorePatient(actor, id);
  }, "Patient restored");
}
