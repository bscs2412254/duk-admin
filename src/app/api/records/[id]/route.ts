import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deleteRecord, recordHistory, updateRecord } from "@/lib/services/records";

/** GET /api/records/:id: the record with all earlier versions. */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => ({ versions: await recordHistory(actor, (await ctx.params).id) }));

/** PUT /api/records/:id: creates a new version (the old one is kept). */
export const PUT = apiRoute<IdContext>("write", async (req, ctx, actor) => updateRecord(actor, (await ctx.params).id, await readJson(req)));

/** DELETE /api/records/:id (admin) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteRecord(actor, (await ctx.params).id);
  return { ok: true };
});
