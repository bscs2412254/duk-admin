import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deleteBmi, updateBmi } from "@/lib/services/bmi";

/** PUT /api/bmi/:id: BMI and category are recalculated. */
export const PUT = apiRoute<IdContext>("write", async (req, ctx, actor) => updateBmi(actor, (await ctx.params).id, await readJson(req)));

/** DELETE /api/bmi/:id (admin) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteBmi(actor, (await ctx.params).id);
  return { ok: true };
});
