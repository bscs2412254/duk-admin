import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { patientSummary } from "@/lib/services/reports";
import { AppError } from "@/lib/errors";
import { ageInYears, formatDate, formatDateTime } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n";
import { BMI_DISCLAIMER } from "@/lib/bmi";
import { PrintButton } from "@/components/print-button";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Patient summary" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid">
      <h2 className="mb-2 border-b border-slate-300 pb-1 text-sm font-bold tracking-wide text-slate-700 uppercase">{title}</h2>
      {children}
    </section>
  );
}

const cell = "border-b border-slate-200 px-2 py-1.5 text-start align-top";

export default async function PrintPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const p = await patientSummary(user, id).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  const t = await getT();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-6 flex justify-end gap-2">
        <LinkButton href={`/patients/${p.id}`} variant="outline">
          {t("Back to profile")}
        </LinkButton>
        <PrintButton />
      </div>
      <article className="rounded-xl bg-white p-8 text-[0.9rem] text-slate-800 shadow-sm print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-brand-700 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-brand-700 uppercase">{t("Dar-ul-Khushnud · Patient summary")}</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{p.fullName}</h1>
            <p className="text-slate-600">
              {p.patientCode} · {t("{n} years", { n: ageInYears(p.dob) })} · {enumLabel(t, p.gender)} · {t("Blood group")} {p.bloodGroup ?? t("unknown")}
            </p>
          </div>
          <p className="text-end text-xs text-slate-500">
            {t("Printed {when}", { when: formatDateTime(new Date()) })}
            <br />
            {t("by {name}", { name: user.fullName })}
            <br />
            <strong>{t("CONFIDENTIAL")}</strong>
          </p>
        </header>

        <Section title={t("Details")}>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            <p>
              <strong>{t("Date of birth")}:</strong> {formatDate(p.dob)}
            </p>
            <p>
              <strong>{t("Admission")}:</strong> {formatDate(p.admissionDate)}
            </p>
            <p>
              <strong>{t("Condition")}:</strong> {t(p.conditionCategory)}
            </p>
            <p>
              <strong>{t("Allergies")}:</strong> {p.allergies ?? t("None known")}
            </p>
            <p>
              <strong>{t("Guardian")}:</strong> {p.guardianName} ({p.guardianPhone})
            </p>
            <p>
              <strong>{t("Emergency")}:</strong> {p.emergencyContactName ? `${p.emergencyContactName} (${p.emergencyContactPhone ?? "—"})` : "—"}
            </p>
            <p className="col-span-2">
              <strong>{t("Address")}:</strong> {p.address}
            </p>
          </div>
        </Section>

        <Section title={t("Active medicines")}>
          {p.medicines.length === 0 ? (
            <p className="text-slate-500">{t("None")}</p>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className={cell}>{t("Medicine")}</th>
                  <th className={cell}>{t("Dose")}</th>
                  <th className={cell}>{t("Frequency")}</th>
                  <th className={cell}>{t("Since")}</th>
                  <th className={cell}>{t("Prescribed by")}</th>
                </tr>
              </thead>
              <tbody>
                {p.medicines.map((m) => (
                  <tr key={m.id}>
                    <td className={cell}>{m.name}</td>
                    <td className={cell}>{m.dose}</td>
                    <td className={cell}>{m.frequency}</td>
                    <td className={cell}>{formatDate(m.startDate)}</td>
                    <td className={cell}>{m.prescribedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section title={t("Medical history")}>
          {p.medicalRecords.length === 0 ? (
            <p className="text-slate-500">{t("No records")}</p>
          ) : (
            <ul className="space-y-2">
              {p.medicalRecords.map((r) => (
                <li key={r.id} className="break-inside-avoid">
                  <strong>{formatDate(r.recordDate)}: {r.diagnosis}</strong> ({r.doctorName}
                  {r.hospital ? `, ${r.hospital}` : ""})
                  {r.treatment && <p className="text-slate-600">
                      {t("Treatment")}: {r.treatment}
                    </p>}
                  {r.symptoms && <p className="text-slate-600">
                      {t("Notes")}: {r.symptoms}
                    </p>}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={t("Appointments (latest 15)")}>
          <table className="w-full">
            <tbody>
              {p.appointments.map((a) => (
                <tr key={a.id}>
                  <td className={cell}>{formatDateTime(a.appointmentAt)}</td>
                  <td className={cell}>
                    {a.doctor.name} ({a.doctor.specialty})
                  </td>
                  <td className={cell}>{a.reason}</td>
                  <td className={cell}>{enumLabel(t, a.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title={t("BMI (latest measurements)")}>
          <table className="w-full">
            <tbody>
              {p.bmiRecords.map((b) => (
                <tr key={b.id}>
                  <td className={cell}>{formatDate(b.measuredOn)}</td>
                  <td className={cell}>
                    {b.heightCm} cm · {b.weightKg} kg
                  </td>
                  <td className={cell}>
                    {t("BMI")} {b.bmi.toFixed(1)}
                  </td>
                  <td className={cell}>
                    {t(b.category)}
                    {b.percentile !== null ? ` (${t("{p}th pct", { p: b.percentile.toFixed(1) })})` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-slate-500">{t(BMI_DISCLAIMER)}</p>
        </Section>

        <Section title={t("Bills (latest 15)")}>
          <table className="w-full">
            <tbody>
              {p.bills.map((b) => (
                <tr key={b.id}>
                  <td className={cell}>{formatDate(b.billDate)}</td>
                  <td className={cell}>{b.description}</td>
                  <td className={cell}>{enumLabel(t, b.paidBy)}</td>
                  <td className={`${cell} text-end`}>{formatCurrency(b.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-end font-semibold">{t("All-time total: {amount}", { amount: formatCurrency(p.billsTotal) })}</p>
        </Section>
      </article>
    </div>
  );
}
