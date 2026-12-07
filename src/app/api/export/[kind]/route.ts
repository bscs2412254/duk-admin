import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api";
import { csvResponse } from "@/lib/csv";
import { appointmentsCsv, billsCsv, fullBackup, patientsCsv } from "@/lib/services/exports";
import { addDays, parseDateOnly, startOfDay, toDateInput, todayDateOnly } from "@/lib/dates";
import { notFound } from "@/lib/errors";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/export/backup        full JSON backup (admin)
 * GET /api/export/patients      CSV
 * GET /api/export/appointments  CSV (?from=&to=)
 * GET /api/export/bills         CSV (?month=&paidBy=&status=&category=&search=)
 */
export const GET = apiRoute<{ params: Promise<{ kind: string }> }>("read", async (req, ctx, actor) => {
  const { kind } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const stamp = toDateInput(todayDateOnly());
  switch (kind) {
    case "backup": {
      const data = await fullBackup(actor);
      return new NextResponse(JSON.stringify(data, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="duk-backup-${stamp}.json"`,
          "Cache-Control": "no-store",
        },
      });
    }
    case "patients":
      return csvResponse(`patients-${stamp}.csv`, await patientsCsv(actor));
    case "appointments": {
      const from = sp.get("from");
      const to = sp.get("to");
      return csvResponse(
        `appointments-${stamp}.csv`,
        await appointmentsCsv(
          actor,
          from && DATE_RE.test(from) ? startOfDay(parseDateOnly(from)) : undefined,
          to && DATE_RE.test(to) ? startOfDay(addDays(parseDateOnly(to), 1)) : undefined,
        ),
      );
    }
    case "bills":
      return csvResponse(
        `bills-${sp.get("month") ?? stamp}.csv`,
        await billsCsv(actor, {
          month: sp.get("month") ?? undefined,
          paidBy: sp.get("paidBy") ?? undefined,
          status: sp.get("status") ?? undefined,
          category: sp.get("category") ?? undefined,
          search: sp.get("search") ?? undefined,
        }),
      );
    default:
      throw notFound("Export");
  }
});
