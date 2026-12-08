import Link from "next/link";
import { CalendarClock, Pill, Scale, Stethoscope } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n";
import { activeMedicineWhere } from "@/lib/services/medicines";
import { Card, CardHeader, DefinitionList, Badge } from "@/components/ui/misc";
import { bmiTone } from "@/lib/bmi";
import type { TabProps } from "./context";

export async function OverviewTab({ patient }: TabProps) {
  const now = new Date();
  const [nextAppt, lastRecord, meds, lastBmi] = await Promise.all([
    db.appointment.findFirst({
      where: { patientId: patient.id, status: "SCHEDULED", appointmentAt: { gte: now } },
      orderBy: { appointmentAt: "asc" },
      include: { doctor: { select: { name: true, specialty: true } } },
    }),
    db.medicalRecord.findFirst({ where: { patientId: patient.id, isCurrent: true }, orderBy: { recordDate: "desc" } }),
    db.medicine.findMany({ where: { patientId: patient.id, ...activeMedicineWhere() }, orderBy: { name: "asc" }, take: 6 }),
    db.bmiRecord.findFirst({ where: { patientId: patient.id }, orderBy: { measuredOn: "desc" } }),
  ]);
  const tone = lastBmi ? bmiTone(lastBmi.category) : "neutral";
  const t = await getT();

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title={t("Personal & guardian details")} />
        <div className="p-5">
          <DefinitionList
            items={[
              { label: t("Patient ID"), value: <span className="font-mono">{patient.patientCode}</span> },
              { label: t("Date of birth"), value: formatDate(patient.dob) },
              { label: t("Gender"), value: enumLabel(t, patient.gender) },
              { label: t("Admission date"), value: formatDate(patient.admissionDate) },
              { label: t("Blood group"), value: patient.bloodGroup },
              { label: t("Condition category"), value: t(patient.conditionCategory) },
              { label: t("Guardian"), value: patient.guardianName },
              { label: t("Guardian phone"), value: <a dir="ltr" className="text-brand-700 hover:underline" href={`tel:${patient.guardianPhone}`}>{patient.guardianPhone}</a> },
              { label: t("Address"), value: patient.address },
              { label: t("Emergency contact"), value: patient.emergencyContactName },
              { label: t("Emergency phone"), value: patient.emergencyContactPhone },
              { label: t("Known allergies"), value: patient.allergies ? <span className="font-medium text-red-700">{patient.allergies}</span> : t("None known") },
            ]}
          />
          {patient.notes && (
            <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm whitespace-pre-line text-slate-700">
              <p className="mb-1 text-xs font-medium tracking-wide text-slate-500 uppercase">{t("Notes")}</p>
              {patient.notes}
            </div>
          )}
        </div>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader title={t("Next appointment")} icon={<CalendarClock className="size-5" />} />
          <div className="p-5 text-sm">
            {nextAppt ? (
              <>
                <p className="text-lg font-semibold text-slate-900">{formatDateTime(nextAppt.appointmentAt)}</p>
                <p className="text-slate-600">
                  {nextAppt.doctor.name} ({nextAppt.doctor.specialty})
                </p>
                <p className="text-slate-500">{nextAppt.location}</p>
              </>
            ) : (
              <p className="text-slate-500">{t("No upcoming appointment.")}</p>
            )}
            <Link href={`?tab=appointments`} className="mt-3 inline-block text-brand-700 hover:underline">
              {t("All appointments")} <span className="rtl:hidden">→</span><span className="ltr:hidden">←</span>
            </Link>
          </div>
        </Card>
        <Card>
          <CardHeader title={t("Active medicines")} icon={<Pill className="size-5" />} />
          <ul className="divide-y divide-slate-100 text-sm">
            {meds.length === 0 && <li className="px-5 py-3 text-slate-500">{t("None")}</li>}
            {meds.map((m) => (
              <li key={m.id} className="px-5 py-2.5">
                <p className="font-medium text-slate-900">{m.name}</p>
                <p className="text-slate-500">
                  {m.dose} · {m.frequency}
                </p>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={t("Latest BMI")} icon={<Scale className="size-5" />} />
          <div className="p-5 text-sm">
            {lastBmi ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-2xl font-bold text-slate-900">{Number(lastBmi.bmi).toFixed(1)}</p>
                  <p className="text-slate-500">{formatDate(lastBmi.measuredOn)}</p>
                </div>
                <Badge tone={tone === "good" ? "green" : tone === "bad" ? "red" : tone === "warn" ? "amber" : "gray"}>{t(lastBmi.category)}</Badge>
              </div>
            ) : (
              <p className="text-slate-500">{t("No measurements yet.")}</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title={t("Latest medical record")} icon={<Stethoscope className="size-5" />} />
          <div className="p-5 text-sm">
            {lastRecord ? (
              <>
                <p className="font-semibold text-slate-900">{lastRecord.diagnosis}</p>
                <p className="text-slate-500">
                  {formatDate(lastRecord.recordDate)} · {lastRecord.doctorName}
                </p>
              </>
            ) : (
              <p className="text-slate-500">{t("No records yet.")}</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
