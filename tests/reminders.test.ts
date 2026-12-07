import { describe, expect, it } from "vitest";
import { describeLead, findDueReminder, findDueReminders, leadsToAcknowledge, type ReminderAppointment } from "@/lib/reminders";

const at = (iso: string) => new Date(iso);
const appt = (over: Partial<ReminderAppointment> = {}): ReminderAppointment => ({
  id: "a1",
  appointmentAt: at("2026-12-10T10:00:00Z"),
  status: "SCHEDULED",
  remindBeforeMinutes: [1440, 120],
  reminders: [],
  ...over,
});

describe("reminder timing (report §9)", () => {
  it("nothing is due before the earliest lead time", () => {
    expect(findDueReminder(appt(), at("2026-12-09T09:59:00Z"))).toBeNull();
  });

  it("the 1-day reminder is due once appointment - 1 day has passed", () => {
    const r = findDueReminder(appt(), at("2026-12-09T10:00:00Z"));
    expect(r).toMatchObject({ appointmentId: "a1", minutesBefore: 1440 });
  });

  it("only the most recent due lead time is shown", () => {
    const r = findDueReminder(appt(), at("2026-12-10T08:30:00Z"));
    expect(r?.minutesBefore).toBe(120);
  });

  it("acknowledged reminders are not repeated", () => {
    const a = appt({ reminders: [{ minutesBefore: 1440, acknowledgedAt: at("2026-12-09T10:05:00Z"), snoozedUntil: null }] });
    expect(findDueReminder(a, at("2026-12-09T12:00:00Z"))).toBeNull();
    // ...but the 2-hour reminder still fires later
    expect(findDueReminder(a, at("2026-12-10T08:01:00Z"))?.minutesBefore).toBe(120);
  });

  it("snoozed reminders come back after the snooze ends", () => {
    const a = appt({ reminders: [{ minutesBefore: 120, acknowledgedAt: null, snoozedUntil: at("2026-12-10T08:30:00Z") }] });
    expect(findDueReminder(a, at("2026-12-10T08:20:00Z"))).toBeNull();
    expect(findDueReminder(a, at("2026-12-10T08:31:00Z"))?.minutesBefore).toBe(120);
  });

  it("non-scheduled appointments never remind", () => {
    for (const status of ["COMPLETED", "MISSED", "CANCELLED", "RESCHEDULED"]) {
      expect(findDueReminder(appt({ status }), at("2026-12-10T09:00:00Z"))).toBeNull();
    }
  });

  it("stops reminding 2 hours after the appointment time", () => {
    expect(findDueReminder(appt(), at("2026-12-10T11:59:00Z"))).not.toBeNull();
    expect(findDueReminder(appt(), at("2026-12-10T12:01:00Z"))).toBeNull();
  });

  it("sorts due reminders by appointment time (most urgent first)", () => {
    const list = findDueReminders(
      [appt({ id: "late", appointmentAt: at("2026-12-10T12:00:00Z") }), appt({ id: "early" })],
      at("2026-12-10T09:00:00Z"),
    );
    expect(list.map((r) => r.appointmentId)).toEqual(["early", "late"]);
  });

  it("acknowledging a lead also acknowledges earlier (larger) leads", () => {
    expect(leadsToAcknowledge([1440, 120, 30], 120).sort()).toEqual([120, 1440].sort());
  });

  it("describes lead times in words", () => {
    expect(describeLead(1440)).toBe("1 day before");
    expect(describeLead(2880)).toBe("2 days before");
    expect(describeLead(120)).toBe("2 hours before");
    expect(describeLead(30)).toBe("30 minutes before");
  });
});
