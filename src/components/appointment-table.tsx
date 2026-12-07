import Link from "next/link";
import { Badge, STATUS_TONE } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { AppointmentDialogButton, OutcomeDialogButton, RescheduleDialogButton } from "@/components/dialog-buttons";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteAppointmentAction } from "@/actions/appointments";
import { formatDateTime, toDateTimeInput } from "@/lib/dates";
import { describeLead } from "@/lib/reminders";
import { can } from "@/lib/permissions";
import { titleCase } from "@/lib/format";
import type { RoleName } from "@/lib/constants";
import type { DoctorOption } from "@/components/forms/clinical-forms";

export interface AppointmentRow {
  id: string;
  patientId: string;
  doctorId: string;
  appointmentAt: Date;
  location: string;
  reason: string;
  status: string;
  remindBeforeMinutes: number[];
  visitNotes: string | null;
  patient: { id: string; fullName: string; patientCode: string; deletedAt?: Date | null };
  doctor: { id: string; name: string; specialty: string };
}

export function AppointmentTable({ items, role, doctors, showPatient }: { items: AppointmentRow[]; role: RoleName; doctors: DoctorOption[]; showPatient?: boolean }) {
  const now = new Date();
  const minDateTime = toDateTimeInput(now);
  const write = can(role, "write");
  return (
    <Table>
      <THead>
        <tr>
          <Th>Date & time</Th>
          {showPatient && <Th>Patient</Th>}
          <Th>Doctor</Th>
          <Th>Place & reason</Th>
          <Th>Reminders</Th>
          <Th>Status</Th>
          <Th className="text-right">Actions</Th>
        </tr>
      </THead>
      <TBody>
        {items.map((a) => {
          const overdue = a.status === "SCHEDULED" && a.appointmentAt < now;
          return (
            <tr key={a.id} className="hover:bg-slate-50">
              <Td className="whitespace-nowrap font-medium text-slate-900">{formatDateTime(a.appointmentAt)}</Td>
              {showPatient && (
                <Td>
                  <Link href={`/patients/${a.patient.id}?tab=appointments`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                    {a.patient.fullName}
                  </Link>
                  <p className="font-mono text-xs text-slate-500">{a.patient.patientCode}</p>
                </Td>
              )}
              <Td>
                <p>{a.doctor.name}</p>
                <p className="text-xs text-slate-500">{a.doctor.specialty}</p>
              </Td>
              <Td className="max-w-xs">
                <p>{a.location}</p>
                <p className="text-xs text-slate-500">{a.reason}</p>
                {a.visitNotes && <p className="mt-1 rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">Notes: {a.visitNotes}</p>}
              </Td>
              <Td className="text-xs text-slate-500">{a.remindBeforeMinutes.length ? a.remindBeforeMinutes.map(describeLead).join(", ") : "None"}</Td>
              <Td>
                <Badge tone={overdue ? "red" : STATUS_TONE[a.status]}>{overdue ? "Overdue: update" : titleCase(a.status)}</Badge>
              </Td>
              <Td>
                <div className="flex flex-wrap justify-end gap-1">
                  {write && (
                    <OutcomeDialogButton
                      appointmentId={a.id}
                      status={a.status}
                      visitNotes={a.visitNotes ?? ""}
                      doctors={doctors}
                      minDateTime={minDateTime}
                      next={{ patientId: a.patientId, doctorId: a.doctorId, location: a.location, reason: a.reason, remindBeforeMinutes: a.remindBeforeMinutes, previousAppointmentId: a.id }}
                    />
                  )}
                  {write && a.status === "SCHEDULED" && <RescheduleDialogButton appointmentId={a.id} current={toDateTimeInput(a.appointmentAt)} minDateTime={minDateTime} />}
                  {write && (
                    <AppointmentDialogButton
                      appointmentId={a.id}
                      doctors={doctors}
                      minDateTime={minDateTime}
                      initial={{ doctorId: a.doctorId, appointmentAt: toDateTimeInput(a.appointmentAt), location: a.location, reason: a.reason, remindBeforeMinutes: a.remindBeforeMinutes }}
                    />
                  )}
                  {can(role, "delete") && (
                    <ConfirmAction
                      action={deleteAppointmentAction.bind(null, a.id)}
                      title="Delete appointment?"
                      description={`This permanently removes the appointment on ${formatDateTime(a.appointmentAt)}. To keep history, mark it Cancelled instead.`}
                      iconOnly
                    />
                  )}
                </div>
              </Td>
            </tr>
          );
        })}
      </TBody>
    </Table>
  );
}
