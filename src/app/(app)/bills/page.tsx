import type { Metadata } from "next";
import Link from "next/link";
import { Download, ReceiptText } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { listBills } from "@/lib/services/bills";
import { formatDate } from "@/lib/dates";
import { formatCurrency, titleCase } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n";
import { BILL_CATEGORIES, BILL_STATUSES, PAID_BY } from "@/lib/constants";
import { Badge, Card, EmptyState, PageHeader, STATUS_TONE } from "@/components/ui/misc";
import { AnchorButton } from "@/components/ui/button";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";

export const metadata: Metadata = { title: "Medical bills" };

export default async function BillsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const filter = { month: sp.month, paidBy: sp.paidBy, status: sp.status, category: sp.category, search: sp.search };
  const result = await listBills(user, filter, page);
  const t = await getT();
  const qs = new URLSearchParams(Object.entries(filter).filter((e): e is [string, string] => Boolean(e[1]))).toString();

  return (
    <>
      <PageHeader
        title={t("Medical bills")}
        description={t("All bills across patients. Filter by month, payer or status. Add bills from each patient's profile.")}
        actions={
          <AnchorButton href={`/api/export/bills${qs ? `?${qs}` : ""}`} icon={<Download className="size-4" />}>
            {t("Export CSV")}
          </AnchorButton>
        }
      />
      <Card>
        <FilterBar action="/bills" searchValue={sp.search} searchPlaceholder="Description, patient name or ID" clearHref="/bills">
          <div>
            <label htmlFor="f-month" className="mb-1 block text-xs font-medium text-slate-500">
              {t("Month")}
            </label>
            <input id="f-month" type="month" name="month" defaultValue={sp.month} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          </div>
          <FilterSelect label="Paid by" name="paidBy" value={sp.paidBy} options={[{ value: "", label: "Anyone" }, ...PAID_BY.map((p) => ({ value: p, label: titleCase(p) }))]} />
          <FilterSelect label="Status" name="status" value={sp.status} options={[{ value: "", label: "Any status" }, ...BILL_STATUSES.map((p) => ({ value: p, label: titleCase(p) }))]} />
          <FilterSelect label="Category" name="category" value={sp.category} options={[{ value: "", label: "All categories" }, ...BILL_CATEGORIES.map((p) => ({ value: p, label: titleCase(p) }))]} />
        </FilterBar>
        <div className="flex flex-wrap gap-6 border-b border-slate-100 bg-slate-50 px-5 py-3 text-sm">
          <p>
            <span className="text-slate-500">{t("Bills matching filters:")}</span> <strong>{result.total}</strong>
          </p>
          <p>
            <span className="text-slate-500">{t("Total amount:")}</span> <strong>{formatCurrency(result.sum)}</strong>
          </p>
        </div>
        {result.items.length === 0 ? (
          <EmptyState icon={<ReceiptText className="size-6" />} title={t("No bills match")} />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>{t("Date")}</Th>
                <Th>{t("Patient")}</Th>
                <Th>{t("Description")}</Th>
                <Th className="text-end">{t("Amount")}</Th>
                <Th>{t("Paid by")}</Th>
                <Th>{t("Status")}</Th>
              </tr>
            </THead>
            <TBody>
              {result.items.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <Td className="whitespace-nowrap">{formatDate(b.billDate)}</Td>
                  <Td>
                    <Link href={`/patients/${b.patient.id}?tab=bills`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                      {b.patient.fullName}
                    </Link>
                    <p className="font-mono text-xs text-slate-500">{b.patient.patientCode}</p>
                  </Td>
                  <Td>
                    {b.description}
                    <p className="text-xs text-slate-500">
                      {enumLabel(t, b.category)}
                      {b.receipts.length ? ` · ${t("receipt attached")}` : ""}
                    </p>
                  </Td>
                  <Td className="text-end font-semibold whitespace-nowrap">{formatCurrency(b.amount)}</Td>
                  <Td>{enumLabel(t, b.paidBy)}</Td>
                  <Td>
                    <Badge tone={STATUS_TONE[b.status]}>{enumLabel(t, b.status)}</Badge>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination total={result.total} page={result.page} pageSize={result.pageSize} basePath="/bills" params={sp} />
      </Card>
    </>
  );
}
