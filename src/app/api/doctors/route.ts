import { NextResponse } from "next/server";
import { apiRoute, readJson } from "@/lib/api";
import { createDoctor, listDoctors } from "@/lib/services/doctors";

/** GET /api/doctors?search=&includeInactive=true */
export const GET = apiRoute("read", async (req, _ctx, actor) =>
  listDoctors(actor, { search: req.nextUrl.searchParams.get("search") ?? undefined, includeInactive: req.nextUrl.searchParams.get("includeInactive") === "true" }),
);

/** POST /api/doctors */
export const POST = apiRoute("write", async (req, _ctx, actor) => NextResponse.json(await createDoctor(actor, await readJson(req)), { status: 201 }));
