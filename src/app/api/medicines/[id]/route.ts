import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deleteMedicine, updateMedicine } from "@/lib/services/medicines";

/** PUT /api/medicines/:id */
export const PUT = apiRoute<IdContext>("write", async (req, ctx, actor) => updateMedicine(actor, (await ctx.params).id, await readJson(req)));

/** DELETE /api/medicines/:id (admin) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteMedicine(actor, (await ctx.params).id);
  return { ok: true };
});
