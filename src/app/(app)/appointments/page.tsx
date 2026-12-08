import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Download, List } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { appointmentsInRange, listAppointments } from "@/lib/services/appointments";
import { doctorOptions } from "@/lib/services/doctors";
import { patientOptions } from "@/lib/services/patients";
import { can } from "@/lib/permissions";
import { formatTime, monthKeyTz, parseDateTime, toDateTimeInput } from "@/lib/dates";
import { cn } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { AnchorButton } from "@/components/ui/button";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { AppointmentTable } from "@/components/appointment-table";
import { AppointmentDialogButton } from "@/components/dialog-buttons";
import { getPreferences } from "@/lib/i18n/server";
import { enumLabel, makeT } from "@/lib/i18n";

export const metadata: Metadata = { title: "Appointments" };

const STATUS_DOT: Record<string, string> = {
  SCHEDULED: "bg-sky-500",
  COMPLETED: "bg-emerald-500",
  MISSED: "bg-red-500",
  RESCHEDULED: "bg-amber-500",
  CANCELLED: "bg-slate-400",
};

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const view = sp.view === "calendar" ? "calendar" : "list";
  const { locale } = await getPreferences();
  const t = makeT(locale);
  const [doctors, patients] = await Promise.all([doctorOptions(), can(user.role, "write") ? patientOptions() : Promise.resolve([])]);
  const minDateTime = toDateTimeInput(new Date());

  const toggle = (
    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
      <Link href="/appointments" className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium", view === "list" ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100")}>
        <List className="size-4" /> {t("List")}
      </Link>
      <Link href="/appointments?view=calendar" className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium", view === "calendar" ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100")}>
        <CalendarDays className="size-4" /> {t("Calendar")}
      </Link>
    </div>
  );

  const header = (
    <PageHeader
      title={t("Appointments")}
      description={t("All doctor appointments. Mark outcomes after each visit and book the next one.")}
      actions={
        <>
          {toggle}
          <AnchorButton href="/api/export/appointments" icon={<Download className="size-4" />}>
            {t("Export CSV")}
          </AnchorButton>
          {can(user.role, "write") && <AppointmentDialogButton doctors={doctors} patients={patients} minDateTime={minDateTime} />}
        </>
      }
    />
  );

  if (view === "calendar") {
    const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : monthKeyTz(new Date());
    const [y, m] = month.split("-").map(Number);
    const first = parseDateTime(`${month}-01T00:00`);
    const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
    const last = parseDateTime(`${nextMonth}-01T00:00`);
    const items = await appointmentsInRange(user, first, last);
    const byDay = new Map<number, typeof items>();
    for (const a of items) {
      const day = Number(toDateTimeInput(a.appointmentAt).slice(8, 10));
      byDay.set(day, [...(byDay.get(day) ?? []), a]);
    }
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const startWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
    const todayKey = toDateTimeInput(new Date()).slice(0, 10);
    const cells: (number | null)[] = [...Array(startWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    const title = new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));

    return (
      <>
        {header}
        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <Link href={`/appointments?view=calendar&month=${prevMonth}`} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={t("Previous month")}>
              <ChevronLeft className="size-5 rtl:rotate-180" />
            </Link>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <Link href={`/appointments?view=calendar&month=${nextMonth}`} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={t("Next month")}>
              <ChevronRight className="size-5 rtl:rotate-180" />
            </Link>
          </div>
          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-2">
                {t(d)}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((day, i) => {
              const dayKey = day ? `${month}-${String(day).padStart(2, "0")}` : "";
              const list = day ? byDay.get(day) ?? [] : [];
              return (
                <div key={i} className={cn("min-h-28 border-e border-b border-slate-100 p-1.5", !day && "bg-slate-50/60", dayKey === todayKey && "bg-brand-50/60")}>
                  {day && (
                    <>
                      <p className={cn("mb-1 text-xs font-semibold", dayKey === todayKey ? "text-brand-700" : "text-slate-500")}>{day}</p>
                      <ul className="space-y-1">
                        {list.slice(0, 4).map((a) => (
                          <li key={a.id}>
                            <Link
                              href={`/patients/${a.patient.id}?tab=appointments`}
                              dir="ltr"
                              className="flex items-center gap-1.5 truncate rounded bg-white px-1.5 py-0.5 text-xs text-slate-700 ring-1 ring-slate-200 hover:ring-brand-300"
                              title={`${formatTime(a.appointmentAt)} ${a.patient.fullName}, ${a.doctor.name} (${enumLabel(t, a.status)})`}
                            >
                              <span className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[a.status])} aria-hidden />
                              <span className="font-medium">{formatTime(a.appointmentAt)}</span>
                              <span className="truncate">{a.patient.fullName}</span>
                            </Link>
                          </li>
                        ))}
                        {list.length > 4 && (
                          <li>
                            <Link href={`/appointments?from=${dayKey}&to=${dayKey}`} className="px-1.5 text-xs text-brand-700 hover:underline">
                              {t("+{n} more", { n: list.length - 4 })}
                            </Link>
                          </li>
                        )}
                      </ul>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 px-5 py-3 text-xs text-slate-500">
            {Object.entries(STATUS_DOT).map(([s, c]) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", c)} /> {enumLabel(t, s)}
              </span>
            ))}
          </div>
        </Card>
      </>
    );
  }

  const result = await listAppointments(user, {
    status: sp.status ?? "SCHEDULED",
    from: sp.from || undefined,
    to: sp.to || undefined,
    doctorId: sp.doctorId || undefined,
    search: sp.search || undefined,
    page: sp.page,
  });
  const status = sp.status ?? "SCHEDULED";

  return (
    <>
      {header}
      <Card>
        <FilterBar action="/appointments" searchValue={sp.search} searchPlaceholder="Patient name or ID" clearHref="/appointments">
          <FilterSelect
            label="Status"
            name="status"
            value={status}
            options={[
              { value: "SCHEDULED", label: "Scheduled" },
              { value: "MISSED_PENDING", label: "Overdue (past, not updated)" },
              { value: "COMPLETED", label: "Completed" },
              { value: "MISSED", label: "Missed" },
              { value: "RESCHEDULED", label: "Rescheduled" },
              { value: "CANCELLED", label: "Cancelled" },
              { value: "ALL", label: "All" },
            ]}
          />
          <FilterSelect label="Doctor" name="doctorId" value={sp.doctorId} options={[{ value: "", label: "All doctors" }, ...doctors.map((d) => ({ value: d.id, label: d.name }))]} />
          <div>
            <label htmlFor="f-from" className="mb-1 block text-xs font-medium text-slate-500">
              {t("From")}
            </label>
            <input id="f-from" type="date" name="from" defaultValue={sp.from} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="f-to" className="mb-1 block text-xs font-medium text-slate-500">
              {t("To")}
            </label>
            <input id="f-to" type="date" name="to" defaultValue={sp.to} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          </div>
        </FilterBar>
        {result.items.length === 0 ? (
          <EmptyState icon={<CalendarDays className="size-6" />} title={t("No appointments match")} description={status === "MISSED_PENDING" ? t("Every past appointment has been updated.") : undefined} />
        ) : (
          <AppointmentTable items={result.items} role={user.role} doctors={doctors} showPatient />
        )}
        <Pagination total={result.total} page={result.page} pageSize={result.pageSize} basePath="/appointments" params={{ ...sp, status }} />
      </Card>
    </>
  );
}
