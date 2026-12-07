import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { titleCase } from "@/lib/format";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import type { AuditAction, Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Audit log" };

const ACTIONS: AuditAction[] = ["CREATE", "UPDATE", "DELETE", "RESTORE", "LOGIN", "LOGIN_FAILED", "LOGOUT", "PASSWORD_CHANGE", "EXPORT", "IMPORT"];
const ENTITIES = ["Patient", "MedicalRecord", "Appointment", "Medicine", "Bill", "BmiRecord", "Attachment", "Doctor", "User", "Backup"];
const TONE: Record<string, "green" | "blue" | "red" | "amber" | "gray" | "purple"> = {
  CREATE: "green",
  UPDATE: "blue",
  DELETE: "red",
  RESTORE: "amber",
  LOGIN: "gray",
  LOGIN_FAILED: "red",
  LOGOUT: "gray",
  PASSWORD_CHANGE: "purple",
  EXPORT: "amber",
  IMPORT: "amber",
};
const PAGE_SIZE = 30;

function summarise(details: Prisma.JsonValue): string {
  if (!details || typeof details !== "object") return "";
  const text = JSON.stringify(details);
  return text.length > 220 ? text.slice(0, 220) + "…" : text;
}

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser("admin");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.AuditLogWhereInput = {};
  if (sp.action && (ACTIONS as string[]).includes(sp.action)) where.action = sp.action as AuditAction;
  if (sp.entity && ENTITIES.includes(sp.entity)) where.entity = sp.entity;
  if (sp.search) where.OR = [{ username: { contains: sp.search, mode: "insensitive" } }, { entityId: sp.search }];
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { timestamp: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.auditLog.count({ where }),
  ]);

  return (
    <>
      <PageHeader title="Audit log" description="Who changed what and when. Every create, update, delete, login and export is recorded." />
      <Card>
        <FilterBar action="/audit-log" searchValue={sp.search} searchPlaceholder="Username or record ID" clearHref="/audit-log">
          <FilterSelect label="Action" name="action" value={sp.action} options={[{ value: "", label: "All actions" }, ...ACTIONS.map((a) => ({ value: a, label: titleCase(a) }))]} />
          <FilterSelect label="Record type" name="entity" value={sp.entity} options={[{ value: "", label: "All types" }, ...ENTITIES.map((e) => ({ value: e, label: e }))]} />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState icon={<ScrollText className="size-6" />} title="No log entries" />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>When</Th>
                <Th>User</Th>
                <Th>Action</Th>
                <Th>Record</Th>
                <Th>Details</Th>
              </tr>
            </THead>
            <TBody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="text-sm whitespace-nowrap">{formatDateTime(r.timestamp)}</Td>
                  <Td>
                    {r.username ?? <span className="text-slate-400">anonymous</span>}
                    {r.ipAddress && <p className="text-xs text-slate-400">{r.ipAddress}</p>}
                  </Td>
                  <Td>
                    <Badge tone={TONE[r.action]}>{titleCase(r.action)}</Badge>
                  </Td>
                  <Td className="text-sm">
                    {r.entity}
                    {r.entityId && <p className="font-mono text-xs text-slate-400">{r.entityId}</p>}
                  </Td>
                  <Td className="max-w-md font-mono text-xs break-all text-slate-500">{summarise(r.details)}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination total={total} page={page} pageSize={PAGE_SIZE} basePath="/audit-log" params={sp} />
      </Card>
    </>
  );
}
