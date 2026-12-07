import { NextResponse } from "next/server";
import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { createMedicine, listPatientMedicines } from "@/lib/services/medicines";

/** GET /api/patients/:id/medicines: { active, past } */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => listPatientMedicines(actor, (await ctx.params).id));

/** POST /api/patients/:id/medicines */
export const POST = apiRoute<IdContext>("write", async (req, ctx, actor) =>
  NextResponse.json(await createMedicine(actor, (await ctx.params).id, await readJson(req)), { status: 201 }),
);
