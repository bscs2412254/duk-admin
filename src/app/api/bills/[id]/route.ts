import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deleteBill, updateBill } from "@/lib/services/bills";

/** PUT /api/bills/:id */
export const PUT = apiRoute<IdContext>("write", async (req, ctx, actor) => updateBill(actor, (await ctx.params).id, await readJson(req)));

/** DELETE /api/bills/:id (admin) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteBill(actor, (await ctx.params).id);
  return { ok: true };
});
