import type { Metadata } from "next";
import { CalendarDays, DatabaseBackup, Download, ReceiptText, ShieldCheck, Users } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { Card, CardHeader, PageHeader } from "@/components/ui/misc";
import { AnchorButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Backup & export" };

export default async function BackupPage() {
  await requireUser("admin");
  return (
    <>
      <PageHeader title="Backup & export" description="Download a full copy of the records. Keep backups encrypted and in a safe place." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Full backup (JSON)" icon={<DatabaseBackup className="size-5" />} description="Every table: patients, records, appointments, medicines, bills, BMI, doctors, users (without passwords) and the audit log." />
          <div className="space-y-4 p-5 text-sm text-slate-600">
            <p>File contents (scans, photos) are not included, to keep the download small; they remain safely in the database and are covered by the database provider&apos;s automatic backups.</p>
            <AnchorButton href="/api/export/backup" variant="primary" icon={<Download className="size-4" />}>
              Download full backup
            </AnchorButton>
          </div>
        </Card>
        <Card>
          <CardHeader title="Spreadsheet exports (CSV)" icon={<Download className="size-5" />} description="Opens in Excel or Google Sheets." />
          <div className="flex flex-wrap gap-2 p-5">
            <AnchorButton href="/api/export/patients" icon={<Users className="size-4" />}>
              Patients
            </AnchorButton>
            <AnchorButton href="/api/export/appointments" icon={<CalendarDays className="size-4" />}>
              Appointments
            </AnchorButton>
            <AnchorButton href="/api/export/bills" icon={<ReceiptText className="size-4" />}>
              Bills
            </AnchorButton>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Backup routine (recommended)" icon={<ShieldCheck className="size-5" />} />
          <ol className="list-decimal space-y-2 py-5 pr-5 pl-10 text-sm text-slate-700">
            <li>
              <strong>Automatic:</strong> the hosted PostgreSQL database (Neon / Vercel Postgres / Supabase) keeps automatic daily backups with point-in-time restore. Make sure this is enabled on the plan in use.
            </li>
            <li>
              <strong>Weekly:</strong> an admin downloads the full JSON backup and copies it to an encrypted external drive kept in a locked place (e.g. a password-protected 7-Zip archive or BitLocker drive).
            </li>
            <li>
              <strong>Monthly:</strong> test a restore into a spare database (see the README) so you know the backups work.
            </li>
            <li>Never email backups or store them on shared computers: they contain confidential medical information.</li>
          </ol>
        </Card>
      </div>
    </>
  );
}
