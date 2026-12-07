import { CalendarDays } from "lucide-react";
import { listPatientAppointments } from "@/lib/services/appointments";
import { Card, CardHeader, EmptyState } from "@/components/ui/misc";
import { AppointmentDialogButton } from "@/components/dialog-buttons";
import { AppointmentTable } from "@/components/appointment-table";
import type { TabProps } from "./context";

export async function AppointmentsTab({ user, patient, doctors, minDateTime, canWrite }: TabProps) {
  const items = await listPatientAppointments(user, patient.id);
  const now = new Date();
  const upcoming = items.filter((a) => a.appointmentAt >= now).reverse();
  const past = items.filter((a) => a.appointmentAt < now);
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Upcoming appointments"
          description="Staff receive pop-up reminders before each appointment."
          actions={canWrite && <AppointmentDialogButton doctors={doctors} minDateTime={minDateTime} initial={{ patientId: patient.id }} />}
        />
        {upcoming.length ? (
          <AppointmentTable items={upcoming} role={canWrite ? user.role : "VIEWER"} doctors={doctors} />
        ) : (
          <EmptyState icon={<CalendarDays className="size-6" />} title="No upcoming appointments" />
        )}
      </Card>
      <Card>
        <CardHeader title="Past appointments" description="Mark each visit Completed or Missed and add visit notes." />
        {past.length ? <AppointmentTable items={past} role={canWrite ? user.role : "VIEWER"} doctors={doctors} /> : <EmptyState title="No past appointments" />}
      </Card>
    </div>
  );
}
