import { FileImage, FileText, FolderOpen } from "lucide-react";
import { listAttachments } from "@/lib/services/attachments";
import { formatDateTime } from "@/lib/dates";
import { formatBytes, titleCase } from "@/lib/format";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { UploadDialogButton } from "@/components/dialog-buttons";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteAttachmentAction } from "@/actions/clinical";
import type { TabProps } from "./context";

export async function DocumentsTab({ user, patient, canWrite, canDelete }: TabProps) {
  const files = await listAttachments(user, patient.id);
  return (
    <Card>
      <CardHeader title="Documents & files" description="Scanned reports, receipts, photos and other documents. Files are stored securely and only visible to logged-in staff." actions={canWrite && <UploadDialogButton patientId={patient.id} />} />
      {files.length === 0 ? (
        <EmptyState icon={<FolderOpen className="size-6" />} title="No files yet" description="Upload PDF or image files up to 2 MB." />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>File</Th>
              <Th>Type</Th>
              <Th>Size</Th>
              <Th>Uploaded</Th>
              <Th className="text-right">Actions</Th>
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
                  <Badge>{titleCase(f.kind)}</Badge>
                  {f.medicalRecordId && <p className="mt-1 text-xs text-slate-500">Linked to a medical record</p>}
                  {f.billId && <p className="mt-1 text-xs text-slate-500">Linked to a bill</p>}
                </Td>
                <Td>{formatBytes(f.size)}</Td>
                <Td className="text-sm">
                  {formatDateTime(f.createdAt)}
                  {f.uploadedBy && <p className="text-xs text-slate-500">by {f.uploadedBy.fullName}</p>}
                </Td>
                <Td>
                  <div className="flex justify-end">
                    {canDelete && <ConfirmAction action={deleteAttachmentAction.bind(null, f.id)} title="Delete file?" description={`Permanently delete "${f.title || f.fileName}"?`} iconOnly />}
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
