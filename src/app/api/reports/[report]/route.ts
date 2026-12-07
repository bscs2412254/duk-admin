import { apiRoute } from "@/lib/api";
import { appointmentsReport, monthlyBillsReport, patientSummary } from "@/lib/services/reports";
import { badRequest, notFound } from "@/lib/errors";
import { monthKeyTz } from "@/lib/dates";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/reports/monthly-bills?month=YYYY-MM
 * GET /api/reports/appointments?from=YYYY-MM-DD&to=YYYY-MM-DD
 * GET /api/reports/patient-summary?patientId=...
 */
export const GET = apiRoute<{ params: Promise<{ report: string }> }>("read", async (req, ctx, actor) => {
  const { report } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  switch (report) {
    case "monthly-bills": {
      const month = sp.get("month") ?? monthKeyTz(new Date());
      if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest("month must be YYYY-MM");
      return monthlyBillsReport(actor, month);
    }
    case "appointments": {
      const from = sp.get("from");
      const to = sp.get("to");
      if (!from || !to || !DATE_RE.test(from) || !DATE_RE.test(to)) throw badRequest("from and to must be YYYY-MM-DD");
      return appointmentsReport(actor, from, to);
    }
    case "patient-summary": {
      const patientId = sp.get("patientId");
      if (!patientId) throw badRequest("patientId is required");
      return patientSummary(actor, patientId);
    }
    default:
      throw notFound("Report");
  }
});
