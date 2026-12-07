import { NextResponse } from "next/server";
import { apiRoute, readJson, searchParamsObject } from "@/lib/api";
import { createPatient, listPatients } from "@/lib/services/patients";

/** GET /api/patients?search=ali&sort=name|code|admissionDate|nextAppointment&order=asc&status=ACTIVE&condition=&doctorId=&page=1&pageSize=15 */
export const GET = apiRoute("read", async (req, _ctx, actor) => listPatients(actor, searchParamsObject(req)));

/** POST /api/patients: add a patient; returns it with its new Patient ID (DK-0001). */
export const POST = apiRoute("write", async (req, _ctx, actor) => NextResponse.json(await createPatient(actor, await readJson(req)), { status: 201 }));
