import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deleteAppointment, getAppointment, rescheduleAppointment, updateAppointment } from "@/lib/services/appointments";

/** GET /api/appointments/:id */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => getAppointment(actor, (await ctx.params).id));

/**
 * PATCH /api/appointments/:id: update status (COMPLETED, MISSED, CANCELLED...), visit notes or details.
 * Send { "reschedule": true, "appointmentAt": "..." } to mark it RESCHEDULED and create the new appointment.
 */
export const PATCH = apiRoute<IdContext>("write", async (req, ctx, actor) => {
  const { id } = await ctx.params;
  const body = (await readJson(req)) as Record<string, unknown>;
  if (body && body.reschedule === true) {
    return rescheduleAppointment(actor, id, { appointmentAt: body.appointmentAt, visitNotes: body.visitNotes });
  }
  return updateAppointment(actor, id, body);
});

/** DELETE /api/appointments/:id (admin) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteAppointment(actor, (await ctx.params).id);
  return { ok: true };
});
