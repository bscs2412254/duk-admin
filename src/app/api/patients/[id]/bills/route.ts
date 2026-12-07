import { NextResponse } from "next/server";
import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { createBill, listPatientBills } from "@/lib/services/bills";

/** GET /api/patients/:id/bills: bills with running total and per-month totals. */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => listPatientBills(actor, (await ctx.params).id));

/** POST /api/patients/:id/bills */
export const POST = apiRoute<IdContext>("write", async (req, ctx, actor) =>
  NextResponse.json(await createBill(actor, (await ctx.params).id, await readJson(req)), { status: 201 }),
);
