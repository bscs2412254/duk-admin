import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deleteDoctor, updateDoctor } from "@/lib/services/doctors";

/** PUT /api/doctors/:id */
export const PUT = apiRoute<IdContext>("write", async (req, ctx, actor) => updateDoctor(actor, (await ctx.params).id, await readJson(req)));

/** DELETE /api/doctors/:id (admin; refused if the doctor has appointments) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteDoctor(actor, (await ctx.params).id);
  return { ok: true };
});
