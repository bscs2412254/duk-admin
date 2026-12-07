/**
 * Pure reminder logic (no database access) so it can be unit tested.
 *
 * Each appointment has one or more lead times (e.g. 1440 = 1 day before, 120 = 2 hours before).
 * A reminder for lead time L is "due" once (appointmentAt - L minutes) has passed, while the
 * appointment is still SCHEDULED and not more than GRACE_AFTER_MINUTES in the past.
 * Only the most recent due lead time is shown per appointment. Acknowledging it also
 * acknowledges any earlier (larger) lead times, so staff are not shown stale duplicates.
 */

export const GRACE_AFTER_MINUTES = 120;
export const DEFAULT_SNOOZE_MINUTES = 15;

export interface ReminderState {
  minutesBefore: number;
  acknowledgedAt: Date | null;
  snoozedUntil: Date | null;
}

export interface ReminderAppointment {
  id: string;
  appointmentAt: Date;
  status: string;
  remindBeforeMinutes: number[];
  reminders: ReminderState[];
}

export interface DueReminder {
  appointmentId: string;
  minutesBefore: number;
  dueAt: Date;
}

export function reminderDueAt(appointmentAt: Date, minutesBefore: number): Date {
  return new Date(appointmentAt.getTime() - minutesBefore * 60_000);
}

export function findDueReminder(appt: ReminderAppointment, now: Date): DueReminder | null {
  if (appt.status !== "SCHEDULED") return null;
  if (appt.appointmentAt.getTime() + GRACE_AFTER_MINUTES * 60_000 < now.getTime()) return null;

  const leads = [...new Set(appt.remindBeforeMinutes.filter((m) => Number.isFinite(m) && m >= 0))];
  const dueLeads = leads.filter((m) => reminderDueAt(appt.appointmentAt, m).getTime() <= now.getTime());
  if (dueLeads.length === 0) return null;

  const latest = Math.min(...dueLeads);
  const state = appt.reminders.find((r) => r.minutesBefore === latest);
  if (state?.acknowledgedAt) return null;
  if (state?.snoozedUntil && state.snoozedUntil.getTime() > now.getTime()) return null;

  return { appointmentId: appt.id, minutesBefore: latest, dueAt: reminderDueAt(appt.appointmentAt, latest) };
}

/** Due reminders, most urgent (soonest appointment) first. */
export function findDueReminders(appts: ReminderAppointment[], now: Date): DueReminder[] {
  return appts
    .map((a) => ({ a, r: findDueReminder(a, now) }))
    .filter((x): x is { a: ReminderAppointment; r: DueReminder } => x.r !== null)
    .sort((x, y) => x.a.appointmentAt.getTime() - y.a.appointmentAt.getTime())
    .map((x) => x.r);
}

/** Lead times to mark acknowledged when the reminder for `minutesBefore` is acknowledged. */
export function leadsToAcknowledge(remindBeforeMinutes: number[], minutesBefore: number): number[] {
  return [...new Set(remindBeforeMinutes.filter((m) => m >= minutesBefore))];
}

export function describeLead(minutes: number): string {
  if (minutes === 0) return "at the time";
  if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? "" : "s"} before`;
  if (minutes % 60 === 0) return `${minutes / 60} hour${minutes === 60 ? "" : "s"} before`;
  return `${minutes} minutes before`;
}
