import { apiRoute, readJson, type IdContext } from "@/lib/api";
import { deletePatient, getPatient, updatePatient } from "@/lib/services/patients";
import { toDateInput } from "@/lib/dates";
import type { Actor } from "@/lib/auth/current-user";

/** GET /api/patients/:id */
export const GET = apiRoute<IdContext>("read", async (_req, ctx, actor) => getPatient(actor, (await ctx.params).id));

/** PUT /api/patients/:id: full update (all required fields). */
export const PUT = apiRoute<IdContext>("write", async (req, ctx, actor) => updatePatient(actor, (await ctx.params).id, await readJson(req)));

/** PATCH /api/patients/:id: partial update; missing fields keep their current values. */
export const PATCH = apiRoute<IdContext>("write", async (req, ctx, actor) => {
  const { id } = await ctx.params;
  const body = (await readJson(req)) as Record<string, unknown>;
  const current = await currentValues(actor, id);
  return updatePatient(actor, id, { ...current, ...(body && typeof body === "object" ? body : {}) });
});

/** DELETE /api/patients/:id: soft delete (marks inactive; history is kept). Admin only. */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deletePatient(actor, (await ctx.params).id);
  return { ok: true, softDeleted: true };
});

async function currentValues(actor: Actor, id: string) {
  const p = await getPatient(actor, id);
  return {
    fullName: p.fullName,
    dob: toDateInput(p.dob),
    gender: p.gender,
    admissionDate: toDateInput(p.admissionDate),
    guardianName: p.guardianName,
    guardianPhone: p.guardianPhone,
    address: p.address,
    emergencyContactName: p.emergencyContactName,
    emergencyContactPhone: p.emergencyContactPhone,
    conditionCategory: p.conditionCategory,
    bloodGroup: p.bloodGroup,
    allergies: p.allergies,
    notes: p.notes,
    status: p.status,
  };
}
