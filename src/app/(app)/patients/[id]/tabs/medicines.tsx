import { AlertTriangle, Pill } from "lucide-react";
import { listPatientMedicines } from "@/lib/services/medicines";
import { addDays, formatDate, toDateInput, todayDateOnly } from "@/lib/dates";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { MedicineDialogButton } from "@/components/dialog-buttons";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteMedicineAction } from "@/actions/clinical";
import type { TabProps } from "./context";
import { getT } from "@/lib/i18n/server";
import type { TFunction } from "@/lib/i18n";

type Med = Awaited<ReturnType<typeof listPatientMedicines>>["active"][number];

function MedTable({ items, patientId, today, canWrite, canDelete, active, t }: { items: Med[]; patientId: string; today: string; canWrite: boolean; canDelete: boolean; active: boolean; t: TFunction }) {
  const soon = addDays(todayDateOnly(), 7).getTime();
  return (
    <Table>
      <THead>
        <tr>
          <Th>{t("Medicine")}</Th>
          <Th>{t("Dose & frequency")}</Th>
          <Th>{t("Period")}</Th>
          <Th>{t("Prescribed by")}</Th>
          <Th>{t("Stock")}</Th>
          <Th className="text-end">{t("Actions")}</Th>
        </tr>
      </THead>
      <TBody>
        {items.map((m) => {
          const low = m.quantityInStock !== null && m.lowStockThreshold !== null && m.quantityInStock <= m.lowStockThreshold;
          const ending = active && m.endDate && m.endDate.getTime() <= soon;
          return (
            <tr key={m.id} className="hover:bg-slate-50">
              <Td>
                <p className="font-semibold text-slate-900">{m.name}</p>
                {m.notes && <p className="text-xs text-slate-500">{m.notes}</p>}
              </Td>
              <Td>
                {m.dose}
                <p className="text-xs text-slate-500">{m.frequency}</p>
              </Td>
              <Td className="whitespace-nowrap">
                {formatDate(m.startDate)} – {m.endDate ? formatDate(m.endDate) : t("ongoing")}
                {ending && (
                  <p>
                    <Badge tone="amber">{t("Ends soon: refill?")}</Badge>
                  </p>
                )}
              </Td>
              <Td>{m.prescribedBy}</Td>
              <Td>
                {m.quantityInStock ?? "—"}
                {low && (
                  <p>
                    <Badge tone="red">
                      <AlertTriangle className="size-3" /> {t("Low stock")}
                    </Badge>
                  </p>
                )}
              </Td>
              <Td>
                <div className="flex justify-end gap-1">
                  {canWrite && (
                    <MedicineDialogButton
                      patientId={patientId}
                      medicineId={m.id}
                      today={today}
                      initial={{
                        name: m.name,
                        dose: m.dose,
                        frequency: m.frequency,
                        startDate: toDateInput(m.startDate),
                        endDate: toDateInput(m.endDate),
                        prescribedBy: m.prescribedBy,
                        notes: m.notes ?? "",
                        quantityInStock: m.quantityInStock?.toString() ?? "",
                        lowStockThreshold: m.lowStockThreshold?.toString() ?? "",
                      }}
                    />
                  )}
                  {canDelete && <ConfirmAction action={deleteMedicineAction.bind(null, m.id)} title="Delete medicine?" description={t("Remove {name} from this patient's medicines? To keep history, set an end date instead.", { name: m.name })} iconOnly />}
                </div>
              </Td>
            </tr>
          );
        })}
      </TBody>
    </Table>
  );
}

export async function MedicinesTab({ user, patient, today, canWrite, canDelete }: TabProps) {
  const { active, past } = await listPatientMedicines(user, patient.id);
  const t = await getT();
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t("Active medicines")} description={t("No end date, or ending today or later.")} actions={canWrite && <MedicineDialogButton patientId={patient.id} today={today} />} />
        {active.length ? (
          <MedTable items={active} patientId={patient.id} today={today} canWrite={canWrite} canDelete={canDelete} active t={t} />
        ) : (
          <EmptyState icon={<Pill className="size-6" />} title={t("No active medicines")} />
        )}
      </Card>
      <Card>
        <CardHeader title={t("Past medicines")} />
        {past.length ? <MedTable items={past} patientId={patient.id} today={today} canWrite={canWrite} canDelete={canDelete} active={false} t={t} /> : <EmptyState title={t("No past medicines")} />}
      </Card>
    </div>
  );
}
