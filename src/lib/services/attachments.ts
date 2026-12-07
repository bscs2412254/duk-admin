import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { ATTACHMENT_KINDS, ATTACHMENT_MAX_BYTES, ATTACHMENT_MIME_TYPES } from "@/lib/constants";
import { ensurePatient } from "@/lib/services/patients";

type Kind = (typeof ATTACHMENT_KINDS)[number];

/** Check the real file type from its first bytes, not just the browser-reported MIME type. */
export function sniffMime(bytes: Uint8Array): string | null {
  const b = bytes;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50)
    return "image/webp";
  return null;
}

function safeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ]+/g, "_").trim().slice(0, 120);
  return cleaned || "file";
}

export async function uploadAttachment(
  actor: Actor,
  params: { patientId: string; kind: string; file: File; title?: string | null; medicalRecordId?: string | null; billId?: string | null },
) {
  if (!can(actor.role, "write")) throw forbidden();
  await ensurePatient(params.patientId, { forWrite: true });
  if (!(ATTACHMENT_KINDS as readonly string[]).includes(params.kind)) throw badRequest("Invalid attachment type");
  const file = params.file;
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) throw badRequest("Please choose a file to upload");
  if (file.size > ATTACHMENT_MAX_BYTES) throw badRequest("File is too large. The maximum size is 2 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime || !(ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime)) {
    throw badRequest("Only PDF, JPG, PNG or WebP files are allowed");
  }
  if (params.kind === "PHOTO" && !mime.startsWith("image/")) throw badRequest("A patient photo must be an image");

  if (params.medicalRecordId) {
    const r = await db.medicalRecord.findUnique({ where: { id: params.medicalRecordId }, select: { patientId: true } });
    if (!r || r.patientId !== params.patientId) throw notFound("Medical record");
  }
  if (params.billId) {
    const b = await db.bill.findUnique({ where: { id: params.billId }, select: { patientId: true } });
    if (!b || b.patientId !== params.patientId) throw notFound("Bill");
  }

  return db.$transaction(async (tx) => {
    const att = await tx.attachment.create({
      data: {
        patientId: params.patientId,
        kind: params.kind as Kind,
        title: params.title?.trim() || null,
        fileName: safeFileName(file.name),
        mimeType: mime,
        size: bytes.byteLength,
        data: bytes,
        medicalRecordId: params.medicalRecordId || null,
        billId: params.billId || null,
        uploadedById: actor.id,
      },
      select: { id: true, fileName: true, kind: true, size: true },
    });
    await audit(actor, "CREATE", "Attachment", att.id, { patientId: params.patientId, kind: att.kind, fileName: att.fileName }, tx);
    return att;
  });
}

export async function listAttachments(actor: Actor, patientId: string) {
  if (!can(actor.role, "read")) throw forbidden();
  await ensurePatient(patientId);
  return db.attachment.findMany({
    where: { patientId },
    select: {
      id: true,
      kind: true,
      title: true,
      fileName: true,
      mimeType: true,
      size: true,
      createdAt: true,
      medicalRecordId: true,
      billId: true,
      uploadedBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getAttachmentFile(actor: Actor, id: string) {
  if (!can(actor.role, "read")) throw forbidden();
  const att = await db.attachment.findUnique({ where: { id } });
  if (!att) throw notFound("File");
  return att;
}

export async function deleteAttachment(actor: Actor, id: string) {
  if (!can(actor.role, "delete")) throw forbidden();
  const att = await db.attachment.findUnique({ where: { id }, select: { id: true, patientId: true, fileName: true, kind: true } });
  if (!att) throw notFound("File");
  await db.$transaction(async (tx) => {
    await tx.attachment.delete({ where: { id } });
    await audit(actor, "DELETE", "Attachment", id, att, tx);
  });
}
