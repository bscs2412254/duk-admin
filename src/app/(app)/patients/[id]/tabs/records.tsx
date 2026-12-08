import Link from "next/link";
import { FileText, History, Paperclip } from "lucide-react";
import { listRecords, recordHistory } from "@/lib/services/records";
import { formatDate, formatDateTime, toDateInput } from "@/lib/dates";
import { formatBytes } from "@/lib/format";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/misc";
import { RecordDialogButton, UploadDialogButton } from "@/components/dialog-buttons";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteRecordAction } from "@/actions/clinical";
import type { TabProps } from "./context";
import { getT } from "@/lib/i18n/server";
import type { TFunction } from "@/lib/i18n";

function Detail({ label, value, t }: { label: string; value: string | null; t: TFunction }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">{t(label)}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-slate-700">{value}</dd>
    </div>
  );
}

export async function RecordsTab({ user, patient, doctors, today, canWrite, canDelete, sp }: TabProps) {
  const records = await listRecords(user, patient.id);
  const history = sp.history ? await recordHistory(user, sp.history) : null;
  const t = await getT();

  return (
    <Card>
      <CardHeader
        title={t("Medical record timeline")}
        description={t("Newest first. Edits are saved as new versions; nothing is silently overwritten.")}
        actions={canWrite && <RecordDialogButton patientId={patient.id} doctors={doctors} today={today} />}
      />
      {history && history.length > 0 && (
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <History className="size-4" /> {t("Version history ({n} versions)", { n: history.length })}
            </p>
            <Link href={`/patients/${patient.id}?tab=records`} className="text-sm text-brand-700 hover:underline">
              {t("Close history")}
            </Link>
          </div>
          <ol className="space-y-3">
            {history.map((v) => (
              <li key={v.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                <p className="font-medium">
                  {t("Version {n}", { n: v.version })} {v.isCurrent && <Badge tone="green">{t("Current")}</Badge>}
                </p>
                <p className="text-xs text-slate-500">
                  {v.createdBy ? t("Saved {when} by {name}", { when: formatDateTime(v.createdAt), name: v.createdBy.fullName }) : t("Saved {when}", { when: formatDateTime(v.createdAt) })}
                </p>
                <p className="mt-1">
                  <strong>{v.diagnosis}</strong> · {formatDate(v.recordDate)} · {v.doctorName}
                </p>
                {v.symptoms && <p className="text-slate-600">{v.symptoms}</p>}
                {v.treatment && <p className="text-slate-600">
                    {t("Treatment")}: {v.treatment}
                  </p>}
              </li>
            ))}
          </ol>
        </div>
      )}
      {records.length === 0 ? (
        <EmptyState icon={<FileText className="size-6" />} title={t("No medical records yet")} description={t("Add the first entry: diagnosis, doctor, treatment and any reports.")} />
      ) : (
        <ol className="relative space-y-0 px-5 py-5">
          {records.map((r) => (
            <li key={r.id} className="relative border-s-2 border-brand-100 pb-6 ps-6 last:pb-0">
              <span className="absolute top-1 -start-[7px] size-3 rounded-full bg-brand-500 ring-4 ring-white" aria-hidden />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-brand-700">{formatDate(r.recordDate)}</p>
                  <h3 className="text-base font-semibold text-slate-900">{r.diagnosis}</h3>
                  <p className="text-sm text-slate-500">
                    {r.doctorName}
                    {r.hospital ? ` · ${r.hospital}` : ""}
                    {r.version > 1 && (
                      <>
                        {" · "}
                        <Link href={`/patients/${patient.id}?tab=records&history=${r.id}`} className="text-brand-700 hover:underline">
                          {t("edited (v{n}), view history", { n: r.version })}
                        </Link>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex gap-1">
                  {canWrite && <UploadDialogButton patientId={patient.id} kind="RECORD" medicalRecordId={r.id} label="Attach" small />}
                  {canWrite && (
                    <RecordDialogButton
                      patientId={patient.id}
                      recordId={r.id}
                      doctors={doctors}
                      today={today}
                      initial={{
                        recordDate: toDateInput(r.recordDate),
                        doctorId: r.doctorId ?? "",
                        doctorName: r.doctorName,
                        hospital: r.hospital ?? "",
                        diagnosis: r.diagnosis,
                        symptoms: r.symptoms ?? "",
                        treatment: r.treatment ?? "",
                        testsOrdered: r.testsOrdered ?? "",
                        notes: r.notes ?? "",
                      }}
                    />
                  )}
                  {canDelete && (
                    <ConfirmAction
                      action={deleteRecordAction.bind(null, r.id)}
                      title="Delete medical record?"
                      description={t("All versions of this record will be removed from the timeline. A full copy is kept in the audit log.")}
                      iconOnly
                    />
                  )}
                </div>
              </div>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <Detail t={t} label="Symptoms / notes" value={r.symptoms} />
                <Detail t={t} label="Treatment" value={r.treatment} />
                <Detail t={t} label="Tests ordered" value={r.testsOrdered} />
                <Detail t={t} label="Additional notes" value={r.notes} />
              </dl>
              {r.attachments.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {r.attachments.map((a) => (
                    <li key={a.id}>
                      <a href={`/api/attachments/${a.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
                        <Paperclip className="size-3.5" /> {a.title || a.fileName} <span className="text-slate-400">({formatBytes(a.size)})</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
