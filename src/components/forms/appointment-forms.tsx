"use client";

import { useState } from "react";
import { CalendarPlus, Save } from "lucide-react";
import {
  createAppointmentAction,
  rescheduleAppointmentAction,
  setAppointmentOutcomeAction,
  updateAppointmentAction,
} from "@/actions/appointments";
import { useActionForm } from "@/components/use-action-form";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { REMINDER_LEAD_OPTIONS } from "@/lib/constants";
import type { DoctorOption } from "@/components/forms/clinical-forms";

export interface AppointmentValues {
  patientId: string;
  doctorId: string;
  appointmentAt: string;
  location: string;
  reason: string;
  remindBeforeMinutes: number[];
  previousAppointmentId?: string;
}

interface AppointmentFormProps {
  appointmentId?: string;
  initial?: Partial<AppointmentValues>;
  doctors: DoctorOption[];
  patients?: { id: string; fullName: string; patientCode: string }[];
  minDateTime: string;
  onDone: () => void;
}

/** Book (or edit) an appointment: doctor, date & time, place, reason and reminder lead times (report §6.4). */
export function AppointmentForm({ appointmentId, initial, doctors, patients, minDateTime, onDone }: AppointmentFormProps) {
  const [location, setLocation] = useState(initial?.location ?? "");
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>(
    (input) => (appointmentId ? updateAppointmentAction(appointmentId, input) : createAppointmentAction(input)),
    { arrayKeys: ["remindBeforeMinutes"], onSuccess: onDone },
  );
  const leads = initial?.remindBeforeMinutes ?? [1440, 120];
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      {initial?.previousAppointmentId && <input type="hidden" name="previousAppointmentId" value={initial.previousAppointmentId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {patients ? (
          <Field label="Patient" name="patientId" error={errors.patientId} required className="sm:col-span-2">
            <Select name="patientId" defaultValue={initial?.patientId ?? ""} required error={errors.patientId}>
              <option value="" disabled>
                Select patient…
              </option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.patientCode})
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          !appointmentId && <input type="hidden" name="patientId" value={initial?.patientId} />
        )}
        <Field label="Doctor" name="doctorId" error={errors.doctorId} required>
          <Select
            name="doctorId"
            defaultValue={initial?.doctorId ?? ""}
            required
            error={errors.doctorId}
            onChange={(e) => {
              const d = doctors.find((x) => x.id === e.target.value);
              if (d && !location) setLocation(d.hospital);
            }}
          >
            <option value="" disabled>
              Select doctor…
            </option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {d.specialty}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date & time" name="appointmentAt" error={errors.appointmentAt} required>
          <Input type="datetime-local" name="appointmentAt" defaultValue={initial?.appointmentAt} min={appointmentId ? undefined : minDateTime} required error={errors.appointmentAt} />
        </Field>
        <Field label="Hospital / clinic" name="location" error={errors.location} required>
          <Input name="location" value={location} onChange={(e) => setLocation(e.target.value)} required maxLength={200} error={errors.location} />
        </Field>
        <Field label="Reason for visit" name="reason" error={errors.reason} required>
          <Input name="reason" defaultValue={initial?.reason} required maxLength={500} error={errors.reason} placeholder="e.g. 3-monthly epilepsy review" />
        </Field>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Remind staff</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {REMINDER_LEAD_OPTIONS.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="checkbox" name="remindBeforeMinutes" value={o.value} defaultChecked={leads.includes(o.value)} className="accent-brand-600" />
              {o.label}
            </label>
          ))}
        </div>
        {errors.remindBeforeMinutes && <p className="mt-1 text-sm text-red-600">{errors.remindBeforeMinutes}</p>}
      </fieldset>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} icon={<CalendarPlus className="size-4" />}>
          {appointmentId ? "Save changes" : "Book appointment"}
        </Button>
      </div>
    </form>
  );
}

/** After the visit: mark Completed / Missed / Cancelled and add visit notes. */
export function OutcomeForm({ appointmentId, initialStatus, initialNotes, onDone, onBookNext }: { appointmentId: string; initialStatus: string; initialNotes: string; onDone: () => void; onBookNext?: () => void }) {
  const [saved, setSaved] = useState(false);
  const { onSubmit, pending, errors, formError } = useActionForm((input) => setAppointmentOutcomeAction(appointmentId, input), {
    onSuccess: () => (onBookNext ? setSaved(true) : onDone()),
  });
  if (saved && onBookNext) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Status saved. Would you like to book the next appointment now?</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onDone}>
            Not now
          </Button>
          <Button onClick={onBookNext} icon={<CalendarPlus className="size-4" />}>
            Book next appointment
          </Button>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <Field label="Outcome" name="status" error={errors.status} required>
        <Select name="status" defaultValue={initialStatus === "SCHEDULED" ? "COMPLETED" : initialStatus}>
          <option value="COMPLETED">Completed</option>
          <option value="MISSED">Missed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="SCHEDULED">Still scheduled</option>
        </Select>
      </Field>
      <Field label="Visit notes" name="visitNotes" error={errors.visitNotes}>
        <Textarea name="visitNotes" rows={4} defaultValue={initialNotes} placeholder="What the doctor said, next steps…" />
      </Field>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
          Save outcome
        </Button>
      </div>
    </form>
  );
}

export function RescheduleForm({ appointmentId, current, minDateTime, onDone }: { appointmentId: string; current: string; minDateTime: string; onDone: () => void }) {
  const { onSubmit, pending, errors, formError } = useActionForm((input) => rescheduleAppointmentAction(appointmentId, input), { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <p className="text-sm text-slate-600">
        The current appointment is marked <strong>Rescheduled</strong> and a new one is created at the new time, with the same doctor, place and reminders.
      </p>
      <Field label="New date & time" name="appointmentAt" error={errors.appointmentAt} required>
        <Input type="datetime-local" name="appointmentAt" defaultValue={current} min={minDateTime} required error={errors.appointmentAt} />
      </Field>
      <Field label="Reason for rescheduling (optional)" name="visitNotes">
        <Textarea name="visitNotes" rows={2} />
      </Field>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
          Reschedule
        </Button>
      </div>
    </form>
  );
}
