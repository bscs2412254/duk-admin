import { NextResponse } from "next/server";
import { apiRoute, readJson, searchParamsObject } from "@/lib/api";
import { createAppointment, listAppointments } from "@/lib/services/appointments";

/** GET /api/appointments?status=SCHEDULED|MISSED_PENDING|ALL|...&from=YYYY-MM-DD&to=&doctorId=&patientId=&search=&page= */
export const GET = apiRoute("read", async (req, _ctx, actor) => listAppointments(actor, searchParamsObject(req)));

/** POST /api/appointments  { patientId, doctorId, appointmentAt, location, reason, remindBeforeMinutes } */
export const POST = apiRoute("write", async (req, _ctx, actor) => NextResponse.json(await createAppointment(actor, await readJson(req)), { status: 201 }));
