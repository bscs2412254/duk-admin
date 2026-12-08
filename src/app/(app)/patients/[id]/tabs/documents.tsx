import { FileImage, FileText, FolderOpen } from "lucide-react";
import { listAttachments } from "@/lib/services/attachments";
import { formatDateTime } from "@/lib/dates";
import { formatBytes } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { UploadDialogButton } from "@/components/dialog-buttons";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteAttachmentAction } from "@/actions/clinical";
import type { TabProps } from "./context";

export async function DocumentsTab({ user, patient, canWrite, canDelete }: TabProps) {
  const files = await listAttachments(user, patient.id);
  const t = await getT();
  return (
    <Card>
      <CardHeader
        title={t("Documents & files")}
        description={t("Scanned reports, receipts, photos and other documents. Files are stored securely and only visible to logged-in staff.")}
        actions={canWrite && <UploadDialogButton patientId={patient.id} />} />
      {files.length === 0 ? (
        <EmptyState icon={<FolderOpen className="size-6" />} title={t("No files yet")} description={t("Upload PDF or image files up to 2 MB.")} />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>{t("File")}</Th>
              <Th>{t("Type")}</Th>
              <Th>{t("Size")}</Th>
              <Th>{t("Uploaded")}</Th>
              <Th className="text-end">{t("Actions")}</Th>
            </tr>
          </THead>
          <TBody>
            {files.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50">
                <Td>
                  <a href={`/api/attachments/${f.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-medium text-brand-700 hover:underline">
                    {f.mimeType === "application/pdf" ? <FileText className="size-4" /> : <FileImage className="size-4" />}
                    {f.title || f.fileName}
                  </a>
                  {f.title && <p className="text-xs text-slate-500">{f.fileName}</p>}
                </Td>
                <Td>
                  <Badge>{enumLabel(t, f.kind)}</Badge>
                  {f.medicalRecordId && <p className="mt-1 text-xs text-slate-500">{t("Linked to a medical record")}</p>}
                  {f.billId && <p className="mt-1 text-xs text-slate-500">{t("Linked to a bill")}</p>}
                </Td>
                <Td>{formatBytes(f.size)}</Td>
                <Td className="text-sm">
                  {formatDateTime(f.createdAt)}
                  {f.uploadedBy && <p className="text-xs text-slate-500">{t("by {name}", { name: f.uploadedBy.fullName })}</p>}
                </Td>
                <Td>
                  <div className="flex justify-end">
                    {canDelete && <ConfirmAction action={deleteAttachmentAction.bind(null, f.id)} title="Delete file?" description={t("Permanently delete \"{name}\"?", { name: f.title || f.fileName })} iconOnly />}
                  </div>
                </Td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  );
}
