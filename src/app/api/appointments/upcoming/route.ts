import { apiRoute } from "@/lib/api";
import { upcomingWithReminders } from "@/lib/services/appointments";

/**
 * GET /api/appointments/upcoming?days=7
 * Appointments due in the next N days plus reminders that are due now (feeds the pop-ups).
 */
export const GET = apiRoute("read", async (req, _ctx, actor) => {
  const days = Number(req.nextUrl.searchParams.get("days") ?? 7);
  return upcomingWithReminders(actor, Number.isFinite(days) ? days : 7);
});
