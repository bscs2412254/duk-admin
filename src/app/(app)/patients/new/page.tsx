import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/current-user";
import { toDateInput, todayDateOnly } from "@/lib/dates";
import { Card, PageHeader } from "@/components/ui/misc";
import { PatientForm } from "@/components/forms/patient-form";

export const metadata: Metadata = { title: "Add patient" };

export default async function NewPatientPage() {
  await requireUser("write");
  return (
    <>
      <PageHeader title="Add patient" description="A unique Patient ID (e.g. DK-0001) is assigned automatically when you save." />
      <Card className="p-6">
        <PatientForm today={toDateInput(todayDateOnly())} />
      </Card>
    </>
  );
}
