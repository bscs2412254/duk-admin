import { NextResponse } from "next/server";
import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { createAppointment, listPatientAppointments } from "@/lib/services/appointments";

/** GET /api/patients/:id/appointments */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => listPatientAppointments(actor, (await ctx.params).id));

/** POST /api/patients/:id/appointments  { doctorId, appointmentAt, location, reason, remindBeforeMinutes: [1440, 120] } */
export const POST = apiRoute<IdContext>("write", async (req, ctx, actor) => {
  const body = (await readJson(req)) as Record<string, unknown>;
  return NextResponse.json(await createAppointment(actor, { ...body, patientId: (await ctx.params).id }), { status: 201 });
});
