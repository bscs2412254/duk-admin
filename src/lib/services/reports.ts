import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { forbidden, notFound } from "@/lib/errors";
import { addDays, lastMonthKeys, monthKey, monthKeyTz, parseDateOnly, startOfDay, startOfMonth } from "@/lib/dates";
import { medicineAlertCounts, activeMedicineWhere } from "@/lib/services/medicines";

export async function dashboardStats(actor: Actor) {
  if (!can(actor.role, "read")) throw forbidden();
  const now = new Date();
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const months = lastMonthKeys(6, now);
  const chartStart = parseDateOnly(`${months[0]}-01`);
  const monthStart = startOfMonth(now);
  const monthStartDateOnly = parseDateOnly(`${monthKeyTz(now)}-01`);
  const live = { patient: { deletedAt: null } };

  const [
    totalPatients,
    activePatients,
    todays,
    weekCount,
    missed,
    billsThisMonth,
    unpaid,
    medAlerts,
    apptsForChart,
    billsForChart,
    byCondition,
  ] = await Promise.all([
    db.patient.count({ where: { deletedAt: null } }),
    db.patient.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    db.appointment.findMany({
      where: { ...live, appointmentAt: { gte: today, lt: tomorrow } },
      include: { patient: { select: { id: true, fullName: true, patientCode: true } }, doctor: { select: { name: true, specialty: true } } },
      orderBy: { appointmentAt: "asc" },
    }),
    db.appointment.count({ where: { ...live, status: "SCHEDULED", appointmentAt: { gte: now, lt: weekEnd } } }),
    db.appointment.count({ where: { ...live, status: "SCHEDULED", appointmentAt: { lt: now } } }),
    db.bill.aggregate({ where: { ...live, billDate: { gte: monthStartDateOnly } }, _sum: { amount: true }, _count: true }),
    db.bill.aggregate({ where: { ...live, status: { not: "PAID" } }, _sum: { amount: true }, _count: true }),
    medicineAlertCounts(),
    db.appointment.findMany({
      where: { ...live, appointmentAt: { gte: startOfDay(chartStart) } },
      select: { appointmentAt: true, status: true },
    }),
    db.bill.findMany({ where: { ...live, billDate: { gte: chartStart } }, select: { billDate: true, amount: true } }),
    db.patient.groupBy({ by: ["conditionCategory"], where: { deletedAt: null }, _count: { _all: true } }),
  ]);

  const apptByMonth = new Map(months.map((m) => [m, { completed: 0, missed: 0, other: 0 }]));
  for (const a of apptsForChart) {
    const bucket = apptByMonth.get(monthKeyTz(a.appointmentAt));
    if (!bucket) continue;
    if (a.status === "COMPLETED") bucket.completed++;
    else if (a.status === "MISSED") bucket.missed++;
    else bucket.other++;
  }
  const billsByMonth = new Map(months.map((m) => [m, 0]));
  for (const b of billsForChart) {
    const k = monthKey(b.billDate);
    if (billsByMonth.has(k)) billsByMonth.set(k, billsByMonth.get(k)! + Number(b.amount.toString()));
  }

  return {
    totalPatients,
    activePatients,
    todaysAppointments: todays,
    weekAppointments: weekCount,
    missedAppointments: missed,
    billsThisMonth: { amount: Number(billsThisMonth._sum.amount?.toString() ?? 0), count: billsThisMonth._count },
    unpaidBills: { amount: Number(unpaid._sum.amount?.toString() ?? 0), count: unpaid._count },
    medicines: medAlerts,
    monthStart,
    charts: {
      appointments: months.map((m) => ({ month: m, ...apptByMonth.get(m)! })),
      bills: months.map((m) => ({ month: m, amount: Math.round(billsByMonth.get(m)!) })),
      conditions: byCondition
        .map((c) => ({ condition: c.conditionCategory, count: c._count._all }))
        .sort((a, b) => b.count - a.count),
    },
  };
}

/** Bills of a month grouped by payer, category and patient (supports donor reporting). */
export async function monthlyBillsReport(actor: Actor, month: string) {
  if (!can(actor.role, "read")) throw forbidden();
  const start = parseDateOnly(`${month}-01`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const bills = await db.bill.findMany({
    where: { billDate: { gte: start, lt: end }, patient: { deletedAt: null } },
    include: { patient: { select: { id: true, fullName: true, patientCode: true } } },
    orderBy: [{ billDate: "asc" }],
  });
  const rows = bills.map((b) => ({ ...b, amount: Number(b.amount.toString()) }));
  const group = (key: (r: (typeof rows)[number]) => string) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + r.amount);
    return [...m.entries()].map(([k, amount]) => ({ key: k, amount })).sort((a, b) => b.amount - a.amount);
  };
  return {
    month,
    rows,
    total: rows.reduce((s, r) => s + r.amount, 0),
    unpaid: rows.filter((r) => r.status !== "PAID").reduce((s, r) => s + r.amount, 0),
    byPaidBy: group((r) => r.paidBy),
    byCategory: group((r) => r.category),
    byPatient: group((r) => `${r.patient.patientCode} · ${r.patient.fullName}`),
  };
}

export async function appointmentsReport(actor: Actor, from: string, to: string) {
  if (!can(actor.role, "read")) throw forbidden();
  const start = startOfDay(parseDateOnly(from));
  const end = startOfDay(addDays(parseDateOnly(to), 1));
  const items = await db.appointment.findMany({
    where: { appointmentAt: { gte: start, lt: end }, patient: { deletedAt: null } },
    include: { patient: { select: { id: true, fullName: true, patientCode: true } }, doctor: { select: { name: true, specialty: true } } },
    orderBy: { appointmentAt: "asc" },
  });
  const byStatus: Record<string, number> = {};
  for (const a of items) byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
  return { from, to, items, byStatus };
}

/** Everything about one patient for the printable summary. */
export async function patientSummary(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  const patient = await db.patient.findUnique({
    where: { id: patientId },
    include: {
      medicalRecords: { where: { isCurrent: true }, orderBy: { recordDate: "desc" } },
      medicines: { where: activeMedicineWhere(), orderBy: { name: "asc" } },
      appointments: { include: { doctor: { select: { name: true, specialty: true } } }, orderBy: { appointmentAt: "desc" }, take: 15 },
      bmiRecords: { orderBy: { measuredOn: "desc" }, take: 6 },
      bills: { orderBy: { billDate: "desc" }, take: 15 },
    },
  });
  if (!patient) throw notFound("Patient");
  return {
    ...patient,
    bmiRecords: patient.bmiRecords.map((r) => ({ ...r, heightCm: Number(r.heightCm), weightKg: Number(r.weightKg), bmi: Number(r.bmi) })),
    bills: patient.bills.map((b) => ({ ...b, amount: Number(b.amount.toString()) })),
    billsTotal: (await db.bill.aggregate({ where: { patientId }, _sum: { amount: true } }))._sum.amount?.toString() ?? "0",
  };
}
