import type { Metadata } from "next";
import Link from "next/link";
import { Download, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { listPatients, conditionOptions } from "@/lib/services/patients";
import { doctorOptions } from "@/lib/services/doctors";
import { ageInYears, formatDate, formatDateTime } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n";
import { Badge, Card, EmptyState, PageHeader, STATUS_TONE } from "@/components/ui/misc";
import { AnchorButton, LinkButton } from "@/components/ui/button";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";

export const metadata: Metadata = { title: "Patients" };

type SP = Record<string, string | undefined>;

export default async function PatientsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [result, conditions, doctors] = await Promise.all([
    listPatients(user, {
      search: sp.search,
      sort: sp.sort,
      order: sp.order,
      status: sp.status,
      condition: sp.condition || undefined,
      doctorId: sp.doctorId || undefined,
      page: sp.page,
    }),
    conditionOptions(),
    doctorOptions(),
  ]);
  const now = new Date();
  const t = await getT();

  return (
    <>
      <PageHeader
        title={t("Patients")}
        description={t("Search by name, Patient ID or guardian phone number. Sort and filter the list.")}
        actions={
          <>
            <AnchorButton href="/api/export/patients" icon={<Download className="size-4" />}>
              {t("Export CSV")}
            </AnchorButton>
            {can(user.role, "write") && (
              <LinkButton href="/patients/new" icon={<UserPlus className="size-4" />}>
                {t("Add patient")}
              </LinkButton>
            )}
          </>
        }
      />
      <Card>
        <FilterBar action="/patients" searchValue={sp.search} searchPlaceholder="Name, DK-0001, or 0300…" clearHref="/patients">
          <FilterSelect
            label="Sort by"
            name="sort"
            value={sp.sort ?? "name"}
            options={[
              { value: "name", label: "Name" },
              { value: "code", label: "Patient ID" },
              { value: "admissionDate", label: "Admission date" },
              { value: "nextAppointment", label: "Next appointment" },
            ]}
          />
          <FilterSelect label="Order" name="order" value={sp.order ?? "asc"} options={[{ value: "asc", label: "Ascending" }, { value: "desc", label: "Descending" }]} />
          <FilterSelect label="Condition" name="condition" value={sp.condition} options={[{ value: "", label: "All conditions" }, ...conditions.map((c) => ({ value: c, label: t(c) }))]} />
          <FilterSelect label="Doctor" name="doctorId" value={sp.doctorId} options={[{ value: "", label: "All doctors" }, ...doctors.map((d) => ({ value: d.id, label: d.name }))]} />
          <FilterSelect
            label="Status"
            name="status"
            value={sp.status ?? "ACTIVE"}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "INACTIVE", label: "Inactive" },
              { value: "ALL", label: "All" },
            ]}
          />
        </FilterBar>
        {result.items.length === 0 ? (
          <EmptyState
            title={t("No patients found")}
            description={t(sp.search ? "Try a different name, ID or phone number." : "Add the first patient to get started.")}
            action={can(user.role, "write") ? <LinkButton href="/patients/new">{t("Add patient")}</LinkButton> : undefined}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>{t("Patient ID")}</Th>
                <Th>{t("Name")}</Th>
                <Th>{t("Age / gender")}</Th>
                <Th>{t("Condition")}</Th>
                <Th>{t("Guardian")}</Th>
                <Th>{t("Admitted")}</Th>
                <Th>{t("Next appointment")}</Th>
                <Th>{t("Status")}</Th>
              </tr>
            </THead>
            <TBody>
              {result.items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <Td className="font-mono text-xs font-semibold text-slate-600">{p.patientCode}</Td>
                  <Td>
                    <Link href={`/patients/${p.id}`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                      {p.fullName}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {t("{n} y", { n: ageInYears(p.dob, now) })} · {enumLabel(t, p.gender)}
                  </Td>
                  <Td>{t(p.conditionCategory)}</Td>
                  <Td>
                    <p>{p.guardianName}</p>
                    <p className="text-xs text-slate-500">{p.guardianPhone}</p>
                  </Td>
                  <Td className="whitespace-nowrap">{formatDate(p.admissionDate)}</Td>
                  <Td className="whitespace-nowrap">
                    {p.nextAppointment ? (
                      <>
                        <p>{formatDateTime(p.nextAppointment.at)}</p>
                        <p className="text-xs text-slate-500">{p.nextAppointment.doctor}</p>
                      </>
                    ) : (
                      <span className="text-slate-400">{t("None")}</span>
                    )}
                  </Td>
                  <Td>
                    <Badge tone={STATUS_TONE[p.status]}>{p.deletedAt ? t("Deleted") : enumLabel(t, p.status)}</Badge>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination total={result.total} page={result.page} pageSize={result.pageSize} basePath="/patients" params={sp} />
      </Card>
    </>
  );
}
