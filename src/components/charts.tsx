"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/format";
import { formatDate, formatMonth } from "@/lib/dates";
import { useT } from "@/components/i18n-provider";

/**
 * Chart palette. Categorical slots use a validated colour-blind-safe order (blue, orange, aqua);
 * single-series charts use the brand teal. Text always uses neutral inks, never series colours.
 */
const SERIES = { s1: "#257de0", s2: "#f47230", s3: "#00b894" } as const;
const BRAND = "#0d7e74";
const SURFACE = "#ffffff";
const GRID = "#e2e8f0";
const AXIS_TEXT = "#64748b";
const axisProps = { stroke: GRID, tick: { fill: AXIS_TEXT, fontSize: 12 }, tickLine: false } as const;
const tooltipStyle = { borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, boxShadow: "0 4px 12px rgba(15,23,42,.08)" } as const;

function TableView({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  const t = useT();
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-slate-500 hover:text-slate-700">{t("View as table")}</summary>
      <table className="mt-2 w-full text-start">
        <thead>
          <tr className="text-xs text-slate-500">
            {headers.map((h) => (
              <th key={h} className="py-1 pe-3 font-medium">
                {t(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100">
              {r.map((c, j) => (
                <td key={j} className="py-1 pe-3 text-slate-700">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function AppointmentsChart({ data }: { data: { month: string; completed: number; missed: number; other: number }[] }) {
  const t = useT();
  const rows = data.map((d) => ({ ...d, label: formatMonth(d.month) }));
  return (
    <div>
      <div className="h-64" role="img" aria-label={t("Appointments per month by outcome")} dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis allowDecimals={false} {...axisProps} axisLine={false} />
            <Tooltip cursor={{ fill: "rgba(148,163,184,.12)" }} contentStyle={tooltipStyle} />
            <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12, color: AXIS_TEXT }} />
            <Bar dataKey="completed" name={t("Completed")} stackId="a" fill={SERIES.s1} stroke={SURFACE} strokeWidth={2} />
            <Bar dataKey="missed" name={t("Missed")} stackId="a" fill={SERIES.s2} stroke={SURFACE} strokeWidth={2} />
            <Bar dataKey="other" name={t("Scheduled / other")} stackId="a" fill={SERIES.s3} stroke={SURFACE} strokeWidth={2} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView headers={["Month", "Completed", "Missed", "Scheduled / other"]} rows={rows.map((r) => [r.label, r.completed, r.missed, r.other])} />
    </div>
  );
}

export function BillsChart({ data }: { data: { month: string; amount: number }[] }) {
  const t = useT();
  const rows = data.map((d) => ({ ...d, label: formatMonth(d.month) }));
  return (
    <div>
      <div className="h-64" role="img" aria-label={t("Medical bills per month")} dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barCategoryGap="32%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} axisLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
            <Tooltip cursor={{ fill: "rgba(148,163,184,.12)" }} contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(Number(v)), t("Total")]} />
            <Bar dataKey="amount" name={t("Total")} fill={BRAND} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <TableView headers={["Month", "Total"]} rows={rows.map((r) => [r.label, formatCurrency(r.amount)])} />
    </div>
  );
}

export function ConditionsChart({ data }: { data: { condition: string; count: number }[] }) {
  const t = useT();
  const height = Math.max(160, data.length * 38 + 30);
  const rows = data.map((d) => ({ ...d, condition: t(d.condition) }));
  return (
    <div style={{ height }} role="img" aria-label={t("Patients by condition category")} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 28, left: 8, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" allowDecimals={false} {...axisProps} />
          <YAxis type="category" dataKey="condition" width={170} {...axisProps} axisLine={false} />
          <Tooltip cursor={{ fill: "rgba(148,163,184,.12)" }} contentStyle={tooltipStyle} formatter={(v) => [v, t("Patients")]} />
          <Bar dataKey="count" name={t("Patients")} fill={BRAND} radius={[0, 4, 4, 0]} label={{ position: "right", fill: AXIS_TEXT, fontSize: 12 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BmiTrendChart({ data, adult }: { data: { measuredOn: string; bmi: number; weightKg: number }[]; adult: boolean }) {
  const t = useT();
  const rows = data.map((d) => ({ ...d, label: formatDate(d.measuredOn) }));
  const values = rows.map((r) => r.bmi);
  const min = Math.floor(Math.min(...values, adult ? 17 : 12) - 1);
  const max = Math.ceil(Math.max(...values, adult ? 31 : 20) + 1);
  return (
    <div className="h-64" role="img" aria-label={t("BMI over time")} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          {adult && <ReferenceArea y1={18.5} y2={24.9} fill="#10b981" fillOpacity={0.08} ifOverflow="hidden" label={{ value: t("Normal range (adult)"), fill: AXIS_TEXT, fontSize: 11, position: "insideTopLeft" }} />}
          <XAxis dataKey="label" {...axisProps} />
          <YAxis domain={[min, max]} {...axisProps} axisLine={false} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(v, name) => (name === "bmi" ? [Number(v).toFixed(1), t("BMI")] : [`${v} kg`, t("Weight")])}
          />
          <Line type="monotone" dataKey="bmi" stroke={BRAND} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: SURFACE, fill: BRAND }} activeDot={{ r: 6, stroke: SURFACE, strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
