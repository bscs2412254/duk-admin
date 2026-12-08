import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Pill } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { listActiveMedicines } from "@/lib/services/medicines";
import { formatDate } from "@/lib/dates";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Medicines" };

export default async function MedicinesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const filter = sp.filter === "low" || sp.filter === "ending" ? sp.filter : "all";
  const items = await listActiveMedicines(user, { search: sp.search, filter });
  const t = await getT();
  return (
    <>
      <PageHeader
        title={t("Medicines")}
        description={t("All active prescriptions across the Centre, with low-stock and refill alerts. Add or change medicines from each patient's profile.")}
      />
      <Card>
        <FilterBar action="/medicines" searchValue={sp.search} searchPlaceholder="Medicine or patient name" clearHref="/medicines">
          <FilterSelect
            label="Show"
            name="filter"
            value={filter}
            options={[
              { value: "all", label: "All active medicines" },
              { value: "low", label: "Low stock only" },
              { value: "ending", label: "Ending within 7 days" },
            ]}
          />
        </FilterBar>
        {items.length === 0 ? (
          <EmptyState icon={<Pill className="size-6" />} title={t("No medicines match")} />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>{t("Patient")}</Th>
                <Th>{t("Medicine")}</Th>
                <Th>{t("Dose & frequency")}</Th>
                <Th>{t("Until")}</Th>
                <Th>{t("Stock")}</Th>
                <Th>{t("Alerts")}</Th>
              </tr>
            </THead>
            <TBody>
              {items.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <Td>
                    <Link href={`/patients/${m.patient.id}?tab=medicines`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                      {m.patient.fullName}
                    </Link>
                    <p className="font-mono text-xs text-slate-500">{m.patient.patientCode}</p>
                  </Td>
                  <Td className="font-medium text-slate-900">{m.name}</Td>
                  <Td>
                    {m.dose}
                    <p className="text-xs text-slate-500">{m.frequency}</p>
                  </Td>
                  <Td className="whitespace-nowrap">{m.endDate ? formatDate(m.endDate) : t("Ongoing")}</Td>
                  <Td>{m.quantityInStock ?? "—"}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {m.lowStock && (
                        <Badge tone="red">
                          <AlertTriangle className="size-3" /> {t("Low stock")}
                        </Badge>
                      )}
                      {m.endingSoon && <Badge tone="amber">{t("Ends soon")}</Badge>}
                    </div>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
