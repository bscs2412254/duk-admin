import { NextResponse } from "next/server";
import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { createRecord, listRecords } from "@/lib/services/records";

/** GET /api/patients/:id/records: current versions, newest first. */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => listRecords(actor, (await ctx.params).id));

/** POST /api/patients/:id/records */
export const POST = apiRoute<IdContext>("write", async (req, ctx, actor) =>
  NextResponse.json(await createRecord(actor, (await ctx.params).id, await readJson(req)), { status: 201 }),
);
