"use server";

import { requireActor } from "@/lib/auth/current-user";
import { runAction } from "@/lib/action-result";
import * as appts from "@/lib/services/appointments";

export async function createAppointmentAction(input: Record<string, unknown>) {
  return runAction(async () => {
    const a = await appts.createAppointment(await requireActor("write"), input);
    return { id: a.id };
  }, "Appointment booked");
}

export async function updateAppointmentAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await appts.updateAppointment(await requireActor("write"), id, input);
  }, "Appointment updated");
}

/** Record the outcome of a visit: Completed / Missed / Cancelled with visit notes. */
export async function setAppointmentOutcomeAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    await appts.updateAppointment(await requireActor("write"), id, { status: input.status, visitNotes: input.visitNotes });
  }, "Appointment status saved");
}

export async function rescheduleAppointmentAction(id: string, input: Record<string, unknown>) {
  return runAction(async () => {
    const next = await appts.rescheduleAppointment(await requireActor("write"), id, { appointmentAt: input.appointmentAt, visitNotes: input.visitNotes });
    return { id: next.id };
  }, "Appointment rescheduled");
}

export async function deleteAppointmentAction(id: string) {
  return runAction(async () => appts.deleteAppointment(await requireActor("delete"), id), "Appointment deleted");
}

export async function acknowledgeReminderAction(appointmentId: string, minutesBefore: number) {
  return runAction(async () => appts.acknowledgeReminder(await requireActor("read"), appointmentId, minutesBefore));
}

export async function snoozeReminderAction(appointmentId: string, minutesBefore: number, minutes: number) {
  return runAction(async () => {
    const until = await appts.snoozeReminder(await requireActor("read"), appointmentId, minutesBefore, minutes);
    return { until: until.toISOString() };
  });
}
