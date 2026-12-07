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

const TONE = { good: "green", warn: "amber", bad: "red", neutral: "gray" } as const;

export async function BmiTab({ user, patient, today, canWrite, canDelete }: TabProps) {
  const rows = await listBmi(user, patient.id);
  const adult = ageInYears(patient.dob) >= 18;
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          {adult
            ? "Adult categories: underweight below 18.5, normal 18.5–24.9, overweight 25–29.9, obese 30 and above."
            : "This patient is under 18, so BMI is classified with WHO BMI-for-age z-scores and percentiles (WHO Child Growth Standards / WHO Growth Reference 2007), not adult cut-offs."}{" "}
          {BMI_DISCLAIMER}
        </p>
      </div>
      <Card>
        <CardHeader title="BMI trend" description="Weight gain or loss over time." icon={<Scale className="size-5" />} actions={canWrite && <BmiDialogButton patientId={patient.id} today={today} />} />
        {rows.length === 0 ? (
          <EmptyState title="No measurements yet" description="Enter height and weight; BMI and its category are calculated automatically." />
        ) : (
          <>
            <div className="p-5">
              <BmiTrendChart adult={adult} data={rows.map((r) => ({ measuredOn: r.measuredOn.toISOString(), bmi: r.bmi, weightKg: r.weightKg }))} />
            </div>
            <Table>
              <THead>
                <tr>
                  <Th>Date</Th>
                  <Th>Height</Th>
                  <Th>Weight</Th>
                  <Th>BMI</Th>
                  <Th>Category</Th>
                  <Th>Method</Th>
                  <Th className="text-right">Actions</Th>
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
                      <Badge tone={TONE[bmiTone(r.category)]}>{r.category}</Badge>
                    </Td>
                    <Td className="text-xs text-slate-500">
                      {r.method === "ADULT" ? "Adult" : "WHO BMI-for-age"}
                      {r.percentile !== null && (
                        <p>
                          {r.percentile.toFixed(1)}th percentile (z {r.zScore?.toFixed(2)})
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
                        {canDelete && <ConfirmAction action={deleteBmiAction.bind(null, r.id)} title="Delete measurement?" description={`Delete the BMI measurement from ${formatDate(r.measuredOn)}?`} iconOnly />}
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
