import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { acknowledgeReminder, snoozeReminder } from "@/lib/services/appointments";
import { badRequest } from "@/lib/errors";

/**
 * POST /api/appointments/:id/acknowledge  { minutesBefore: 120 }         -> acknowledge the reminder
 * POST /api/appointments/:id/acknowledge  { minutesBefore: 120, snoozeMinutes: 15 } -> snooze it instead
 */
export const POST = apiRoute<IdContext>("read", async (req, ctx, actor) => {
  const { id } = await ctx.params;
  const body = (await readJson(req)) as { minutesBefore?: unknown; snoozeMinutes?: unknown };
  const minutesBefore = Number(body?.minutesBefore);
  if (!Number.isInteger(minutesBefore) || minutesBefore < 0) throw badRequest("minutesBefore must be a whole number of minutes");
  if (body.snoozeMinutes !== undefined) {
    const until = await snoozeReminder(actor, id, minutesBefore, Number(body.snoozeMinutes));
    return { ok: true, snoozedUntil: until.toISOString() };
  }
  await acknowledgeReminder(actor, id, minutesBefore);
  return { ok: true };
});
