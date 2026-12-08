import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarCheck, CalendarClock, CalendarX, Pill, ReceiptText, Search, UserPlus, Users } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { dashboardStats } from "@/lib/services/reports";
import { can } from "@/lib/permissions";
import { formatCurrency } from "@/lib/format";
import { formatTime } from "@/lib/dates";
import { Badge, Card, CardHeader, EmptyState, PageHeader, STATUS_TONE, StatCard } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { AppointmentsChart, BillsChart, ConditionsChart } from "@/components/charts";
import { getPreferences } from "@/lib/i18n/server";
import { enumLabel, makeT } from "@/lib/i18n";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const s = await dashboardStats(user);
  const { locale } = await getPreferences();
  const t = makeT(locale);
  const greeting = new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Karachi" }).format(new Date());

  return (
    <>
      <PageHeader
        title={t("Welcome, {name}", { name: user.fullName.split(" ")[0] })}
        description={greeting}
        actions={
          <>
            {can(user.role, "write") && (
              <LinkButton href="/patients/new" icon={<UserPlus className="size-4" />}>
                {t("Add patient")}
              </LinkButton>
            )}
            <LinkButton href="/patients" variant="outline" icon={<Search className="size-4" />}>
              {t("Search")}
            </LinkButton>
            <LinkButton href="/appointments" variant="outline" icon={<CalendarClock className="size-4" />}>
              {t("Appointments")}
            </LinkButton>
          </>
        }
      />

      {sp.denied && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="size-4" />
          {t("Your role does not have access to that page.")}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("Total patients")} value={s.totalPatients} sub={t("{n} active", { n: s.activePatients })} icon={<Users className="size-6" />} href="/patients" />
        <StatCard label={t("Appointments today")} value={s.todaysAppointments.length} sub={t("{n} more in the next 7 days", { n: s.weekAppointments })} icon={<CalendarCheck className="size-6" />} tone="blue" href="/appointments" />
        <StatCard
          label={t("Missed / not updated")}
          value={s.missedAppointments}
          sub={t("Past appointments still marked Scheduled")}
          icon={<CalendarX className="size-6" />}
          tone={s.missedAppointments ? "red" : "green"}
          href="/appointments?status=MISSED_PENDING"
        />
        <StatCard
          label={t("Bills this month")}
          value={formatCurrency(s.billsThisMonth.amount)}
          sub={t("{n} bills · {amount} unpaid overall", { n: s.billsThisMonth.count, amount: formatCurrency(s.unpaidBills.amount) })}
          icon={<ReceiptText className="size-6" />}
          tone="purple"
          href="/bills"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={t("Today's appointments")} description={t("Always listed here in case a reminder pop-up is missed.")} icon={<CalendarClock className="size-5" />} />
          {s.todaysAppointments.length === 0 ? (
            <EmptyState title={t("No appointments today")} description={t("Upcoming appointments appear here on the day.")} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {s.todaysAppointments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                  <div className="w-20 text-lg font-bold text-brand-700">{formatTime(a.appointmentAt)}</div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/patients/${a.patient.id}?tab=appointments`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                      {a.patient.fullName}
                    </Link>
                    <p className="truncate text-sm text-slate-500">
                      {a.doctor.name} ({a.doctor.specialty}) · {a.location}
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[a.status]}>{enumLabel(t, a.status)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={t("Medicine alerts")} icon={<Pill className="size-5" />} />
          <div className="space-y-3 p-5">
            <Link href="/medicines" className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 hover:bg-slate-100">
              <span className="text-sm text-slate-600">{t("Active prescriptions")}</span>
              <span className="text-xl font-bold text-slate-900">{s.medicines.active}</span>
            </Link>
            <Link href="/medicines?filter=low" className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 hover:bg-slate-100">
              <span className="flex items-center gap-2 text-sm text-slate-600">
                {s.medicines.lowStock > 0 && <AlertTriangle className="size-4 text-amber-600" />}
                {t("Low stock")}
              </span>
              <span className="text-xl font-bold text-slate-900">{s.medicines.lowStock}</span>
            </Link>
            <Link href="/medicines?filter=ending" className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 hover:bg-slate-100">
              <span className="text-sm text-slate-600">{t("Ending within 7 days (refill?)")}</span>
              <span className="text-xl font-bold text-slate-900">{s.medicines.endingSoon}</span>
            </Link>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("Appointments per month")} description={t("Last 6 months, by outcome")} />
          <div className="p-5">
            <AppointmentsChart data={s.charts.appointments} />
          </div>
        </Card>
        <Card>
          <CardHeader title={t("Medical bills per month")} description={t("Last 6 months, total amount")} />
          <div className="p-5">
            <BillsChart data={s.charts.bills} />
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title={t("Patients by condition category")} />
        <div className="p-5">
          {s.charts.conditions.length ? <ConditionsChart data={s.charts.conditions} /> : <EmptyState title={t("No patients yet")} />}
        </div>
      </Card>
    </>
  );
}
