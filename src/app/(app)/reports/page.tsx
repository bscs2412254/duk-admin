import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, CalendarRange, Download, Printer, ReceiptText } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { appointmentsReport, monthlyBillsReport } from "@/lib/services/reports";
import { addDays, formatDate, formatDateTime, formatMonth, monthKeyTz, toDateInput, todayDateOnly } from "@/lib/dates";
import { formatCurrency, titleCase } from "@/lib/format";
import { Badge, Card, CardHeader, EmptyState, PageHeader, STATUS_TONE } from "@/components/ui/misc";
import { AnchorButton } from "@/components/ui/button";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Reports" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : monthKeyTz(new Date());
  const today = todayDateOnly();
  const from = DATE_RE.test(sp.from ?? "") ? sp.from! : toDateInput(today);
  const to = DATE_RE.test(sp.to ?? "") ? sp.to! : toDateInput(addDays(today, 13));
  const [bills, appts] = await Promise.all([monthlyBillsReport(user, month), appointmentsReport(user, from, to)]);
  const [y, m] = month.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Reports" description="Monthly bill summaries (for donors and audits) and appointment lists. Print or export to CSV/Excel." actions={<span className="no-print"><PrintButton /></span>} />

      <Card className="break-inside-avoid">
        <CardHeader
          title={`Monthly bills: ${formatMonth(month)}`}
          icon={<ReceiptText className="size-5" />}
          actions={
            <form className="no-print flex items-end gap-2" method="get">
              <input type="hidden" name="from" value={from} />
              <input type="hidden" name="to" value={to} />
              <label className="sr-only" htmlFor="r-month">
                Month
              </label>
              <input id="r-month" type="month" name="month" defaultValue={month} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
              <button className="h-9 rounded-lg bg-slate-800 px-3 text-sm font-medium text-white">Show</button>
              <AnchorButton size="sm" href={`/api/export/bills?month=${month}`} icon={<Download className="size-4" />}>
                CSV
              </AnchorButton>
            </form>
          }
        />
        {bills.rows.length === 0 ? (
          <EmptyState icon={<BarChart3 className="size-6" />} title="No bills in this month" />
        ) : (
          <div className="grid gap-6 p-5 lg:grid-cols-3">
            <div>
              <p className="text-sm text-slate-500">Total</p>
              <p className="text-3xl font-bold text-slate-900">{formatCurrency(bills.total)}</p>
              <p className="mt-1 text-sm text-slate-500">
                {bills.rows.length} bills · {formatCurrency(bills.unpaid)} unpaid
              </p>
              <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-700">By payer</h3>
              <ul className="space-y-1 text-sm">
                {bills.byPaidBy.map((r) => (
                  <li key={r.key} className="flex justify-between">
                    <span>{titleCase(r.key)}</span>
                    <span className="font-medium">{formatCurrency(r.amount)}</span>
                  </li>
                ))}
              </ul>
              <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-700">By category</h3>
              <ul className="space-y-1 text-sm">
                {bills.byCategory.map((r) => (
                  <li key={r.key} className="flex justify-between">
                    <span>{titleCase(r.key)}</span>
                    <span className="font-medium">{formatCurrency(r.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-2">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">By patient</h3>
              <Table>
                <THead>
                  <tr>
                    <Th>Patient</Th>
                    <Th className="text-right">Amount</Th>
                  </tr>
                </THead>
                <TBody>
                  {bills.byPatient.map((r) => (
                    <tr key={r.key}>
                      <Td>{r.key}</Td>
                      <Td className="text-right font-medium">{formatCurrency(r.amount)}</Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
              <p className="mt-3 text-xs text-slate-500">
                Period {formatDate(`${month}-01`)} – {formatDate(monthEnd)}. Detailed rows are in the CSV export.
              </p>
            </div>
          </div>
        )}
      </Card>

      <Card className="mt-6 break-inside-avoid">
        <CardHeader
          title="Appointment list"
          description={`${formatDate(from)} – ${formatDate(to)}`}
          icon={<CalendarRange className="size-5" />}
          actions={
            <form className="no-print flex flex-wrap items-end gap-2" method="get">
              <input type="hidden" name="month" value={month} />
              <label className="sr-only" htmlFor="r-from">
                From
              </label>
              <input id="r-from" type="date" name="from" defaultValue={from} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
              <label className="sr-only" htmlFor="r-to">
                To
              </label>
              <input id="r-to" type="date" name="to" defaultValue={to} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
              <button className="h-9 rounded-lg bg-slate-800 px-3 text-sm font-medium text-white">Show</button>
              <AnchorButton size="sm" href={`/api/export/appointments?from=${from}&to=${to}`} icon={<Download className="size-4" />}>
                CSV
              </AnchorButton>
            </form>
          }
        />
        <div className="flex flex-wrap gap-2 px-5 pt-4">
          {Object.entries(appts.byStatus).map(([s, n]) => (
            <Badge key={s} tone={STATUS_TONE[s]}>
              {titleCase(s)}: {n}
            </Badge>
          ))}
        </div>
        {appts.items.length === 0 ? (
          <EmptyState title="No appointments in this period" />
        ) : (
          <Table className="mt-3">
            <THead>
              <tr>
                <Th>Date & time</Th>
                <Th>Patient</Th>
                <Th>Doctor</Th>
                <Th>Location</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {appts.items.map((a) => (
                <tr key={a.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(a.appointmentAt)}</Td>
                  <Td>
                    <Link href={`/patients/${a.patient.id}`} className="font-medium hover:underline">
                      {a.patient.fullName}
                    </Link>{" "}
                    <span className="font-mono text-xs text-slate-500">{a.patient.patientCode}</span>
                  </Td>
                  <Td>{a.doctor.name}</Td>
                  <Td>{a.location}</Td>
                  <Td>{titleCase(a.status)}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="no-print mt-6">
        <CardHeader title="Patient summaries" icon={<Printer className="size-5" />} description="Open a patient's profile and choose “Print summary” to print or save a one-page PDF." />
      </Card>
    </>
  );
}
