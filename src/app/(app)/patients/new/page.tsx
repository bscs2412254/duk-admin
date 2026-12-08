import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/current-user";
import { toDateInput, todayDateOnly } from "@/lib/dates";
import { Card, PageHeader } from "@/components/ui/misc";
import { PatientForm } from "@/components/forms/patient-form";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Add patient" };

export default async function NewPatientPage() {
  await requireUser("write");
  const t = await getT();
  return (
    <>
      <PageHeader title={t("Add patient")} description={t("A unique Patient ID (e.g. DK-0001) is assigned automatically when you save.")} />
      <Card className="p-6">
        <PatientForm today={toDateInput(todayDateOnly())} />
      </Card>
    </>
  );
}
