import { NextResponse, type NextRequest } from "next/server";
import { requireActor, type Actor } from "@/lib/auth/current-user";
import { toErrorInfo, badRequest } from "@/lib/errors";
import type { Permission } from "@/lib/permissions";

export interface IdContext {
  params: Promise<{ id: string }>;
}

/**
 * Wrap a REST route handler: authenticate (JWT cookie), check the role permission,
 * and turn thrown errors into JSON responses with the right HTTP status.
 */
export function apiRoute<C = unknown>(
  permission: Permission,
  handler: (req: NextRequest, ctx: C, actor: Actor) => Promise<unknown>,
) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      const actor = await requireActor(permission);
      const result = await handler(req, ctx, actor);
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown): Response {
  const info = toErrorInfo(err);
  return NextResponse.json({ error: info.message, fieldErrors: info.fieldErrors }, { status: info.status });
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
}

export function searchParamsObject(req: NextRequest): Record<string, string> {
  return Object.fromEntries(req.nextUrl.searchParams.entries());
}
