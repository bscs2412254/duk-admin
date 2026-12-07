import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getPatient } from "@/lib/services/patients";
import { toDateInput, todayDateOnly } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import { Card, PageHeader } from "@/components/ui/misc";
import { PatientForm } from "@/components/forms/patient-form";

export const metadata: Metadata = { title: "Edit patient" };

export default async function EditPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("write");
  const { id } = await params;
  const p = await getPatient(user, id).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  return (
    <>
      <PageHeader title={`Edit ${p.fullName}`} description={`Patient ID ${p.patientCode}`} />
      <Card className="p-6">
        <PatientForm
          patientId={p.id}
          today={toDateInput(todayDateOnly())}
          initial={{
            fullName: p.fullName,
            dob: toDateInput(p.dob),
            gender: p.gender,
            admissionDate: toDateInput(p.admissionDate),
            guardianName: p.guardianName,
            guardianPhone: p.guardianPhone,
            address: p.address,
            emergencyContactName: p.emergencyContactName ?? "",
            emergencyContactPhone: p.emergencyContactPhone ?? "",
            conditionCategory: p.conditionCategory,
            bloodGroup: p.bloodGroup ?? "",
            allergies: p.allergies ?? "",
            notes: p.notes ?? "",
            status: p.status,
          }}
        />
      </Card>
    </>
  );
}
