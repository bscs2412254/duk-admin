import { NextResponse } from "next/server";
import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { createBmi, listBmi } from "@/lib/services/bmi";

/** GET /api/patients/:id/bmi: measurements, oldest first (for trend charts). */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => listBmi(actor, (await ctx.params).id));

/** POST /api/patients/:id/bmi  { measuredOn, heightCm, weightKg }: BMI and category are computed server-side. */
export const POST = apiRoute<IdContext>("write", async (req, ctx, actor) =>
  NextResponse.json(await createBmi(actor, (await ctx.params).id, await readJson(req)), { status: 201 }),
);
