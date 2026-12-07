"use server";

import { requireActor } from "@/lib/auth/current-user";
import { runAction } from "@/lib/action-result";
import * as doctors from "@/lib/services/doctors";
import * as users from "@/lib/services/users";
import { importPatients } from "@/lib/services/import";

// ---- Doctors ----
export async function createDoctorAction(input: Record<string, unknown>) {
  return runAction(async () => {
    const d = await doctors.createDoctor(await requireActor("write"), input);
    return { id: d.id };
  }, "Doctor added");
}
export async function updateDoctorAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await doctors.updateDoctor(await requireActor("write"), id, input);
  }, "Doctor updated");
}
export async function deleteDoctorAction(id: string) {
  return runAction(async () => doctors.deleteDoctor(await requireActor("delete"), id), "Doctor deleted");
}

// ---- Users ----
export async function createUserAction(input: Record<string, unknown>) {
  return runAction(async () => {
    const u = await users.createUser(await requireActor("admin"), input);
    return { id: u.id };
  }, "User created. They must change the password at first login.");
}
export async function updateUserAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await users.updateUser(await requireActor("admin"), id, input);
  }, "User updated");
}
export async function resetUserPasswordAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => users.resetUserPassword(await requireActor("admin"), id, input), "Temporary password set and account unlocked");
}
export async function unlockUserAction(id: string) {
  return runAction(async () => users.unlockUser(await requireActor("admin"), id), "Account unlocked");
}
export async function deleteUserAction(id: string) {
  return runAction(async () => users.deleteUser(await requireActor("admin"), id), "User deleted");
}

// ---- CSV import ----
export async function importPatientsAction(csvText: string, dryRun: boolean) {
  return runAction(async () => importPatients(await requireActor("admin"), csvText, { dryRun }));
}
