import { apiRoute, type IdContext } from "@/lib/api";
import { deleteAttachment, getAttachmentFile } from "@/lib/services/attachments";

/** GET /api/attachments/:id: streams the file to logged-in users only. */
export const GET = apiRoute<IdContext>("read", async (req, ctx, actor) => {
  const att = await getAttachmentFile(actor, (await ctx.params).id);
  const download = req.nextUrl.searchParams.get("download") === "1";
  const name = encodeURIComponent(att.fileName);
  const headers: Record<string, string> = {
    "Content-Type": att.mimeType,
    "Content-Length": String(att.size),
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${name}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  // Only PDF/JPEG/PNG/WebP are ever stored (checked by magic bytes on upload). Images get a strict
  // CSP; PDFs do not, because a sandbox CSP blocks the browser's built-in PDF viewer.
  if (att.mimeType.startsWith("image/")) headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";
  return new Response(new Uint8Array(att.data), { headers });
});

/** DELETE /api/attachments/:id (admin) */
export const DELETE = apiRoute<IdContext>("delete", async (_req, ctx, actor) => {
  await deleteAttachment(actor, (await ctx.params).id);
  return { ok: true };
});
