"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, CalendarClock, MapPin, Stethoscope, User } from "lucide-react";
import { acknowledgeReminderAction, snoozeReminderAction } from "@/actions/appointments";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatTime } from "@/lib/dates";
import { describeLead, DEFAULT_SNOOZE_MINUTES } from "@/lib/reminders";
import { BACKGROUND_HEADER } from "@/lib/auth/constants";

interface DueReminder {
  appointmentId: string;
  minutesBefore: number;
  dueAt: string;
  appointmentAt: string;
  location: string;
  reason: string;
  patient: { id: string; fullName: string; patientCode: string };
  doctor: { name: string; specialty: string };
}

interface UpcomingItem {
  id: string;
  appointmentAt: string;
  location: string;
  patient: { id: string; fullName: string; patientCode: string };
  doctor: { name: string };
}

const POLL_MS = 60_000;
const NOTIFIED_KEY = "duk-notified-reminders";

function reminderKey(r: DueReminder) {
  return `${r.appointmentId}:${r.minutesBefore}`;
}

/**
 * Appointment reminder pop-ups (report §9). Polls GET /api/appointments/upcoming every minute.
 * Due reminders appear as a modal (Acknowledge / Snooze / Open patient) and, if permitted,
 * as a desktop notification so they are seen even when the tab is in the background.
 * Unacknowledged reminders keep reappearing, including after the next login.
 */
export function ReminderPoller() {
  const [due, setDue] = useState<DueReminder[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingItem[]>([]);
  const [showList, setShowList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const dismissedLocally = useRef(new Set<string>());
  const router = useRouter();
  const toast = useToast();

  const notify = useCallback((items: DueReminder[]) => {
    if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(sessionStorage.getItem(NOTIFIED_KEY) ?? "[]");
    } catch {
      seen = [];
    }
    for (const r of items) {
      const key = reminderKey(r);
      if (seen.includes(key)) continue;
      const n = new Notification(`Appointment: ${r.patient.fullName}`, {
        body: `${formatDateTime(r.appointmentAt)} with ${r.doctor.name} at ${r.location}`,
        tag: key,
        requireInteraction: true,
      });
      n.onclick = () => {
        window.focus();
        n.close();
      };
      seen.push(key);
    }
    sessionStorage.setItem(NOTIFIED_KEY, JSON.stringify(seen.slice(-200)));
  }, []);

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/appointments/upcoming?days=1", {
        headers: { [BACKGROUND_HEADER]: "1" },
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { due: DueReminder[]; upcoming: UpcomingItem[] };
      const fresh = data.due.filter((d) => !dismissedLocally.current.has(reminderKey(d)));
      setDue(fresh);
      setUpcoming(data.upcoming);
      notify(fresh);
    } catch {
      // Network hiccup: try again on the next tick.
    }
  }, [notify]);

  useEffect(() => {
    const initial = setTimeout(() => {
      setPermission("Notification" in window ? Notification.permission : "unsupported");
      void poll();
    }, 0);
    const timer = setInterval(() => void poll(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  const current = due[0];

  async function acknowledge(r: DueReminder, then?: () => void) {
    setBusy(true);
    const res = await acknowledgeReminderAction(r.appointmentId, r.minutesBefore);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    dismissedLocally.current.add(reminderKey(r));
    setDue((d) => d.filter((x) => reminderKey(x) !== reminderKey(r)));
    then?.();
  }

  async function snooze(r: DueReminder) {
    setBusy(true);
    const res = await snoozeReminderAction(r.appointmentId, r.minutesBefore, DEFAULT_SNOOZE_MINUTES);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setDue((d) => d.filter((x) => reminderKey(x) !== reminderKey(r)));
    toast.info(`Reminder snoozed for ${DEFAULT_SNOOZE_MINUTES} minutes`);
  }

  async function enableNotifications() {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") toast.success("Desktop notifications enabled");
  }

  const count = due.length;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowList(true)}
        className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        aria-label={`Appointment reminders${count ? `: ${count} due` : ""}`}
      >
        {count ? <BellRing className="size-6 text-amber-600" /> : <Bell className="size-6" />}
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-red-600 text-[0.7rem] font-bold text-white">
            {count}
          </span>
        )}
      </button>

      {/* The pop-up for the most urgent due reminder */}
      <Dialog open={!!current && !showList} onClose={() => current && void snooze(current)} title="Appointment reminder" size="md" locked={busy}>
        {current && (
          <div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
                <BellRing className="size-4" />
                Reminder {describeLead(current.minutesBefore)} the appointment
              </p>
              <p className="mt-2 text-xl font-bold text-slate-900">{current.patient.fullName}</p>
              <p className="text-sm text-slate-600">{current.patient.patientCode}</p>
            </div>
            <dl className="mt-4 space-y-2.5 text-[0.95rem]">
              <div className="flex items-center gap-3">
                <CalendarClock className="size-5 text-brand-600" />
                <dd className="font-semibold">{formatDateTime(current.appointmentAt)}</dd>
              </div>
              <div className="flex items-center gap-3">
                <Stethoscope className="size-5 text-brand-600" />
                <dd>
                  {current.doctor.name} <span className="text-slate-500">({current.doctor.specialty})</span>
                </dd>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="size-5 text-brand-600" />
                <dd>{current.location}</dd>
              </div>
              <div className="flex items-start gap-3">
                <User className="mt-0.5 size-5 text-brand-600" />
                <dd className="text-slate-600">{current.reason}</dd>
              </div>
            </dl>
            {due.length > 1 && <p className="mt-4 text-sm text-slate-500">{due.length - 1} more reminder(s) waiting.</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => void snooze(current)} disabled={busy}>
                Snooze {DEFAULT_SNOOZE_MINUTES} min
              </Button>
              <Button variant="secondary" onClick={() => void acknowledge(current, () => router.push(`/patients/${current.patient.id}?tab=appointments`))} disabled={busy}>
                Open patient
              </Button>
              <Button onClick={() => void acknowledge(current)} loading={busy}>
                Acknowledge
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Bell panel: due reminders + today's upcoming appointments */}
      <Dialog open={showList} onClose={() => setShowList(false)} title="Reminders & today's appointments" size="md">
        {permission === "default" && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">
            <span>Allow desktop notifications so reminders appear even when this tab is in the background.</span>
            <Button size="sm" onClick={() => void enableNotifications()}>
              Enable
            </Button>
          </div>
        )}
        {permission === "denied" && (
          <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Desktop notifications are blocked in this browser. Pop-ups inside the app still work.
          </p>
        )}
        <h3 className="text-sm font-semibold text-slate-700">Due now</h3>
        {due.length === 0 ? (
          <p className="mt-1 mb-4 text-sm text-slate-500">No reminders due.</p>
        ) : (
          <ul className="mt-2 mb-4 space-y-2">
            {due.map((r) => (
              <li key={reminderKey(r)} className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <div className="text-sm">
                  <p className="font-semibold">{r.patient.fullName}</p>
                  <p className="text-slate-600">
                    {formatDateTime(r.appointmentAt)} · {r.doctor.name}
                  </p>
                </div>
                <Button size="sm" onClick={() => void acknowledge(r)} disabled={busy}>
                  Acknowledge
                </Button>
              </li>
            ))}
          </ul>
        )}
        <h3 className="text-sm font-semibold text-slate-700">Next 24 hours</h3>
        {upcoming.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">No appointments in the next 24 hours.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {upcoming.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:bg-slate-50"
                  onClick={() => {
                    setShowList(false);
                    router.push(`/patients/${a.patient.id}?tab=appointments`);
                  }}
                >
                  <span>
                    <span className="font-medium">{a.patient.fullName}</span>
                    <span className="text-slate-500"> · {a.doctor.name}</span>
                  </span>
                  <span className="font-medium text-brand-700">{formatTime(a.appointmentAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </>
  );
}
