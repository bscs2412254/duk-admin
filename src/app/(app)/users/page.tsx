import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { listUsers } from "@/lib/services/users";
import { formatDateTime } from "@/lib/dates";
import { ROLE_LABELS } from "@/lib/constants";
import { Badge, Card, PageHeader, STATUS_TONE } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { ResetPasswordDialogButton, UserDialogButton } from "@/components/forms/admin-forms";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteUserAction, unlockUserAction } from "@/actions/admin";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Users & roles" };

export default async function UsersPage() {
  const me = await requireUser("admin");
  const users = await listUsers(me);
  const now = new Date();
  const t = await getT();
  return (
    <>
      <PageHeader title={t("Users & roles")} description={t("Admin: full access. Staff: add and edit, no delete. Viewer: read-only.")} actions={<UserDialogButton />} />
      <Card>
        <Table>
          <THead>
            <tr>
              <Th>{t("User")}</Th>
              <Th>{t("Role")}</Th>
              <Th>{t("Status")}</Th>
              <Th>{t("Last login")}</Th>
              <Th className="text-end">{t("Actions")}</Th>
            </tr>
          </THead>
          <TBody>
            {users.map((u) => {
              const locked = u.lockedUntil && u.lockedUntil > now;
              return (
                <tr key={u.id} className="hover:bg-slate-50">
                  <Td>
                    <p className="font-semibold text-slate-900">
                      {u.fullName} {u.id === me.id && <span className="text-xs font-normal text-slate-500">({t("you")})</span>}
                    </p>
                    <p className="text-xs text-slate-500" dir="ltr">
                      @{u.username} · {u.email}
                    </p>
                  </Td>
                  <Td>
                    <Badge tone={STATUS_TONE[u.role]}>{t(u.role === "ADMIN" ? "Admin" : u.role === "STAFF" ? "Staff" : "Viewer")}</Badge>
                    <p className="mt-1 text-xs text-slate-500">{t(ROLE_LABELS[u.role])}</p>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {u.active ? <Badge tone="green">{t("Active")}</Badge> : <Badge>{t("Disabled")}</Badge>}
                      {locked && (
                        <Badge tone="red">
                          <Lock className="size-3" /> {t("Locked")}
                        </Badge>
                      )}
                      {u.mustChangePassword && <Badge tone="amber">{t("Must change password")}</Badge>}
                    </div>
                  </Td>
                  <Td className="text-sm whitespace-nowrap">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : t("Never")}</Td>
                  <Td>
                    <div className="flex flex-wrap justify-end gap-1">
                      {locked && (
                        <ConfirmAction action={unlockUserAction.bind(null, u.id)} title="Unlock account?" description={t("Allow @{username} to try logging in again now.", { username: u.username })} confirmLabel="Unlock" triggerLabel="Unlock" successMessage="Account unlocked" danger={false} />
                      )}
                      <ResetPasswordDialogButton userId={u.id} username={u.username} />
                      <UserDialogButton userId={u.id} initial={{ email: u.email, fullName: u.fullName, role: u.role, active: u.active }} />
                      {u.id !== me.id && (
                        <ConfirmAction
                          action={deleteUserAction.bind(null, u.id)}
                          title="Delete user?"
                          description={t("Delete @{username}? Their past actions stay in the audit log. To keep the account but block access, edit it and untick \"Account active\".", { username: u.username })}
                          iconOnly
                        />
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
