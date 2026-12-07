"use server";

import { requireActor } from "@/lib/auth/current-user";
import { runAction } from "@/lib/action-result";
import * as records from "@/lib/services/records";
import * as medicines from "@/lib/services/medicines";
import * as bills from "@/lib/services/bills";
import * as bmi from "@/lib/services/bmi";
import * as attachments from "@/lib/services/attachments";

// ---- Medical records ----
export async function createRecordAction(patientId: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const r = await records.createRecord(await requireActor("write"), patientId, input);
    return { id: r.id };
  }, "Medical record added");
}
export async function updateRecordAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const r = await records.updateRecord(await requireActor("write"), id, input);
    return { id: r.id };
  }, "Record updated (a new version was saved; the previous version is kept)");
}
export async function deleteRecordAction(id: string) {
  return runAction(async () => records.deleteRecord(await requireActor("delete"), id), "Medical record deleted");
}

// ---- Medicines ----
export async function createMedicineAction(patientId: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const m = await medicines.createMedicine(await requireActor("write"), patientId, input);
    return { id: m.id };
  }, "Medicine added");
}
export async function updateMedicineAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await medicines.updateMedicine(await requireActor("write"), id, input);
  }, "Medicine updated");
}
export async function deleteMedicineAction(id: string) {
  return runAction(async () => medicines.deleteMedicine(await requireActor("delete"), id), "Medicine deleted");
}

// ---- Bills ----
export async function createBillAction(patientId: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const b = await bills.createBill(await requireActor("write"), patientId, input);
    return { id: b.id };
  }, "Bill added");
}
export async function updateBillAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await bills.updateBill(await requireActor("write"), id, input);
  }, "Bill updated");
}
export async function deleteBillAction(id: string) {
  return runAction(async () => bills.deleteBill(await requireActor("delete"), id), "Bill deleted");
}

// ---- BMI ----
export async function createBmiAction(patientId: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const r = await bmi.createBmi(await requireActor("write"), patientId, input);
    return { id: r.id, bmi: r.bmi, category: r.category };
  }, "BMI measurement saved");
}
export async function updateBmiAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await bmi.updateBmi(await requireActor("write"), id, input);
  }, "BMI measurement updated");
}
export async function deleteBmiAction(id: string) {
  return runAction(async () => bmi.deleteBmi(await requireActor("delete"), id), "BMI measurement deleted");
}

// ---- Attachments (FormData because they carry a file) ----
export async function uploadAttachmentAction(formData: FormData) {
  return runAction(async () => {
    const actor = await requireActor("write");
    const file = formData.get("file");
    const str = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" && v ? v : null;
    };
    const att = await attachments.uploadAttachment(actor, {
      patientId: str("patientId") ?? "",
      kind: str("kind") ?? "DOCUMENT",
      file: file as File,
      title: str("title"),
      medicalRecordId: str("medicalRecordId"),
      billId: str("billId"),
    });
    return { id: att.id };
  }, "File uploaded");
}
export async function deleteAttachmentAction(id: string) {
  return runAction(async () => attachments.deleteAttachment(await requireActor("delete"), id), "File deleted");
}
