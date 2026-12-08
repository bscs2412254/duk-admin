import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Printer, RotateCcw, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getPatient } from "@/lib/services/patients";
import { doctorOptions } from "@/lib/services/doctors";
import { can } from "@/lib/permissions";
import { AppError } from "@/lib/errors";
import { ageInYears, toDateInput, toDateTimeInput, todayDateOnly } from "@/lib/dates";
import { cn } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n";
import { Badge, STATUS_TONE } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { ConfirmAction } from "@/components/confirm-action";
import { deletePatientAction, restorePatientAction } from "@/actions/patients";
import { OverviewTab } from "./tabs/overview";
import { RecordsTab } from "./tabs/records";
import { MedicinesTab } from "./tabs/medicines";
import { AppointmentsTab } from "./tabs/appointments";
import { BmiTab } from "./tabs/bmi";
import { BillsTab } from "./tabs/bills";
import { DocumentsTab } from "./tabs/documents";

export const metadata: Metadata = { title: "Patient profile" };

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "records", label: "Medical record" },
  { key: "medicines", label: "Medicines" },
  { key: "appointments", label: "Appointments" },
  { key: "bmi", label: "BMI" },
  { key: "bills", label: "Bills" },
  { key: "documents", label: "Documents" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default async function PatientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const tab: TabKey = (TABS.find((x) => x.key === sp.tab)?.key ?? "overview") as TabKey;
  const t = await getT();

  const patient = await getPatient(user, id).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  const doctors = await doctorOptions();
  const deleted = Boolean(patient.deletedAt);
  const ctx = {
    user,
    patient,
    doctors,
    today: toDateInput(todayDateOnly()),
    minDateTime: toDateTimeInput(new Date()),
    canWrite: can(user.role, "write") && !deleted,
    canDelete: can(user.role, "delete") && !deleted,
    sp,
  };
  const counts: Partial<Record<TabKey, number>> = {
    records: patient._count.medicalRecords,
    medicines: patient._count.medicines,
    appointments: patient._count.appointments,
    bmi: patient._count.bmiRecords,
    bills: patient._count.bills,
    documents: patient._count.attachments,
  };

  return (
    <>
      <Link href="/patients" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4 rtl:rotate-180" /> {t("All patients")}
      </Link>

      {deleted && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>{t("This patient was deleted (soft delete). The record is read-only and hidden from lists. All history is kept.")}</span>
          {can(user.role, "delete") && (
            <ConfirmAction
              action={restorePatientAction.bind(null, patient.id)}
              title="Restore patient?"
              description="The patient will become active again and appear in lists."
              confirmLabel="Restore"
              successMessage="Patient restored"
              triggerLabel="Restore"
              triggerVariant="outline"
              danger={false}
            />
          )}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {patient.photoId ? (
            // eslint-disable-next-line @next/next/no-img-element -- authenticated API route, not a static asset
            <img src={`/api/attachments/${patient.photoId}`} alt={t("Photo of {name}", { name: patient.fullName })} className="size-20 rounded-2xl object-cover ring-1 ring-slate-200" />
          ) : (
            <div className="flex size-20 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <UserRound className="size-10" />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{patient.fullName}</h1>
              <Badge tone={STATUS_TONE[patient.status]}>{deleted ? t("Deleted") : enumLabel(t, patient.status)}</Badge>
            </div>
            <p className="mt-1 text-slate-500">
              <span className="font-mono font-semibold text-slate-700">{patient.patientCode}</span> · {t("{n} years", { n: ageInYears(patient.dob) })} · {enumLabel(t, patient.gender)} · {t(patient.conditionCategory)}
            </p>
            {patient.allergies && <p className="mt-1 text-sm font-medium text-red-700">
                {t("Allergies")}: {patient.allergies}
              </p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={`/patients/${patient.id}/print`} variant="outline" icon={<Printer className="size-4" />} target="_blank">
            {t("Print summary")}
          </LinkButton>
          {ctx.canWrite && (
            <LinkButton href={`/patients/${patient.id}/edit`} variant="outline" icon={<Pencil className="size-4" />}>
              {t("Edit")}
            </LinkButton>
          )}
          {ctx.canDelete && (
            <ConfirmAction
              action={deletePatientAction.bind(null, patient.id)}
              title="Delete patient?"
              description={t(
                "{name} will be marked inactive and hidden from lists (soft delete). The medical history is not lost and an admin can restore the patient at any time.",
                { name: patient.fullName },
              )}
              triggerVariant="outline"
              successMessage="Patient deleted (soft delete)"
              redirectTo="/patients"
            />
          )}
        </div>
      </div>

      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label={t("Patient sections")}>
        {TABS.map((tb) => (
          <Link
            key={tb.key}
            href={`/patients/${patient.id}${tb.key === "overview" ? "" : `?tab=${tb.key}`}`}
            aria-current={tab === tb.key ? "page" : undefined}
            className={cn(
              "-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap",
              tab === tb.key ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800",
            )}
          >
            {t(tb.label)}
            {counts[tb.key] !== undefined && <span className="rounded-full bg-slate-100 px-2 text-xs text-slate-600">{counts[tb.key]}</span>}
          </Link>
        ))}
      </nav>

      {tab === "overview" && <OverviewTab {...ctx} />}
      {tab === "records" && <RecordsTab {...ctx} />}
      {tab === "medicines" && <MedicinesTab {...ctx} />}
      {tab === "appointments" && <AppointmentsTab {...ctx} />}
      {tab === "bmi" && <BmiTab {...ctx} />}
      {tab === "bills" && <BillsTab {...ctx} />}
      {tab === "documents" && <DocumentsTab {...ctx} />}
      {deleted && <p className="mt-6 flex items-center gap-1 text-sm text-slate-500"><RotateCcw className="size-4" /> {t("Restore the patient to make changes.")}</p>}
    </>
  );
}
