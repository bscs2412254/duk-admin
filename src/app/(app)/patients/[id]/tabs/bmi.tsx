import { Info, Scale } from "lucide-react";
import { listBmi } from "@/lib/services/bmi";
import { ageInYears, formatDate, toDateInput } from "@/lib/dates";
import { BMI_DISCLAIMER, bmiTone } from "@/lib/bmi";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { BmiDialogButton } from "@/components/dialog-buttons";
import { BmiTrendChart } from "@/components/charts";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteBmiAction } from "@/actions/clinical";
import type { TabProps } from "./context";
import { getT } from "@/lib/i18n/server";

const TONE = { good: "green", warn: "amber", bad: "red", neutral: "gray" } as const;

export async function BmiTab({ user, patient, today, canWrite, canDelete }: TabProps) {
  const rows = await listBmi(user, patient.id);
  const adult = ageInYears(patient.dob) >= 18;
  const t = await getT();
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          {t(
            adult
              ? "Adult categories: underweight below 18.5, normal 18.5–24.9, overweight 25–29.9, obese 30 and above."
              : "This patient is under 18, so BMI is classified with WHO BMI-for-age z-scores and percentiles (WHO Child Growth Standards / WHO Growth Reference 2007), not adult cut-offs.",
          )}{" "}
          {t(BMI_DISCLAIMER)}
        </p>
      </div>
      <Card>
        <CardHeader title={t("BMI trend")} description={t("Weight gain or loss over time.")} icon={<Scale className="size-5" />} actions={canWrite && <BmiDialogButton patientId={patient.id} today={today} />} />
        {rows.length === 0 ? (
          <EmptyState title={t("No measurements yet")} description={t("Enter height and weight; BMI and its category are calculated automatically.")} />
        ) : (
          <>
            <div className="p-5">
              <BmiTrendChart adult={adult} data={rows.map((r) => ({ measuredOn: r.measuredOn.toISOString(), bmi: r.bmi, weightKg: r.weightKg }))} />
            </div>
            <Table>
              <THead>
                <tr>
                  <Th>{t("Date")}</Th>
                  <Th>{t("Height")}</Th>
                  <Th>{t("Weight")}</Th>
                  <Th>{t("BMI")}</Th>
                  <Th>{t("Category")}</Th>
                  <Th>{t("Method")}</Th>
                  <Th className="text-end">{t("Actions")}</Th>
                </tr>
              </THead>
              <TBody>
                {[...rows].reverse().map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td className="whitespace-nowrap">{formatDate(r.measuredOn)}</Td>
                    <Td>{r.heightCm} cm</Td>
                    <Td>{r.weightKg} kg</Td>
                    <Td className="font-semibold text-slate-900">{r.bmi.toFixed(1)}</Td>
                    <Td>
                      <Badge tone={TONE[bmiTone(r.category)]}>{t(r.category)}</Badge>
                    </Td>
                    <Td className="text-xs text-slate-500">
                      {t(r.method === "ADULT" ? "Adult" : "WHO BMI-for-age")}
                      {r.percentile !== null && (
                        <p>
                          {t("{p}th percentile (z {z})", { p: r.percentile.toFixed(1), z: r.zScore?.toFixed(2) ?? "" })}
                        </p>
                      )}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        {canWrite && (
                          <BmiDialogButton
                            patientId={patient.id}
                            bmiId={r.id}
                            today={today}
                            initial={{ measuredOn: toDateInput(r.measuredOn), heightCm: String(r.heightCm), weightKg: String(r.weightKg), notes: r.notes ?? "" }}
                          />
                        )}
                        {canDelete && <ConfirmAction action={deleteBmiAction.bind(null, r.id)} title="Delete measurement?" description={t("Delete the BMI measurement from {date}?", { date: formatDate(r.measuredOn) })} iconOnly />}
                      </div>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </>
        )}
      </Card>
    </div>
  );
}
