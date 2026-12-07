import { Paperclip, ReceiptText } from "lucide-react";
import { listPatientBills } from "@/lib/services/bills";
import { formatDate, formatMonth, toDateInput } from "@/lib/dates";
import { formatCurrency, titleCase } from "@/lib/format";
import { Badge, Card, CardHeader, EmptyState, STATUS_TONE } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { BillDialogButton, UploadDialogButton } from "@/components/dialog-buttons";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteBillAction } from "@/actions/clinical";
import type { TabProps } from "./context";

export async function BillsTab({ user, patient, today, canWrite, canDelete }: TabProps) {
  const { bills, total, unpaid, monthly } = await listPatientBills(user, patient.id);
  return (
    <div className="grid gap-6 lg:grid-cols-4">
      <div className="space-y-6 lg:col-span-1">
        <Card className="p-5">
          <p className="text-sm text-slate-500">Total billed</p>
          <p className="text-2xl font-bold text-slate-900">{formatCurrency(total)}</p>
          <p className="mt-3 text-sm text-slate-500">Unpaid / partial</p>
          <p className={unpaid ? "text-lg font-semibold text-red-700" : "text-lg font-semibold text-slate-900"}>{formatCurrency(unpaid)}</p>
        </Card>
        <Card>
          <CardHeader title="Per month" />
          <ul className="divide-y divide-slate-100 text-sm">
            {monthly.length === 0 && <li className="px-5 py-3 text-slate-500">No bills</li>}
            {monthly.map((m) => (
              <li key={m.month} className="flex justify-between px-5 py-2.5">
                <span className="text-slate-600">{formatMonth(m.month)}</span>
                <span className="font-medium text-slate-900">{formatCurrency(m.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card className="lg:col-span-3">
        <CardHeader title="Medical bills" description="Doctor fees, lab tests, medicine purchases and more." actions={canWrite && <BillDialogButton patientId={patient.id} today={today} />} />
        {bills.length === 0 ? (
          <EmptyState icon={<ReceiptText className="size-6" />} title="No bills yet" />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Date</Th>
                <Th>Description</Th>
                <Th className="text-right">Amount</Th>
                <Th>Paid by</Th>
                <Th>Status</Th>
                <Th>Receipt</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </THead>
            <TBody>
              {bills.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <Td className="whitespace-nowrap">{formatDate(b.billDate)}</Td>
                  <Td>
                    <p className="text-slate-900">{b.description}</p>
                    <p className="text-xs text-slate-500">{titleCase(b.category)}</p>
                  </Td>
                  <Td className="text-right font-semibold whitespace-nowrap text-slate-900">{formatCurrency(b.amount)}</Td>
                  <Td>{titleCase(b.paidBy)}</Td>
                  <Td>
                    <Badge tone={STATUS_TONE[b.status]}>{titleCase(b.status)}</Badge>
                  </Td>
                  <Td>
                    {b.receipts.length ? (
                      b.receipts.map((r) => (
                        <a key={r.id} href={`/api/attachments/${r.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
                          <Paperclip className="size-3.5" /> View
                        </a>
                      ))
                    ) : canWrite ? (
                      <UploadDialogButton patientId={patient.id} kind="RECEIPT" billId={b.id} label="Add" small />
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {canWrite && (
                        <BillDialogButton
                          patientId={patient.id}
                          billId={b.id}
                          today={today}
                          initial={{ billDate: toDateInput(b.billDate), description: b.description, category: b.category, amount: String(b.amount), paidBy: b.paidBy, status: b.status, notes: b.notes ?? "" }}
                        />
                      )}
                      {canDelete && <ConfirmAction action={deleteBillAction.bind(null, b.id)} title="Delete bill?" description={`Delete "${b.description}" (${formatCurrency(b.amount)})? The receipt is deleted too.`} iconOnly />}
                    </div>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
