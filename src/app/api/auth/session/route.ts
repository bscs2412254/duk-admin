import { apiRoute } from "@/lib/api";

/** GET /api/auth/session: the current user. Also renews the idle timer (via proxy.ts). */
export const GET = apiRoute("read", async (_req, _ctx, actor) => ({
  user: { id: actor.id, username: actor.username, fullName: actor.fullName, role: actor.role },
}));
