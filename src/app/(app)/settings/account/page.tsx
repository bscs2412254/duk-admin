import type { Metadata } from "next";
import { KeyRound, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { ROLE_LABELS } from "@/lib/constants";
import { Card, CardHeader, DefinitionList, PageHeader } from "@/components/ui/misc";
import { ChangePasswordForm } from "@/components/forms/change-password-form";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="My account" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" icon={<UserRound className="size-5" />} />
          <div className="p-5">
            <DefinitionList
              items={[
                { label: "Full name", value: user.fullName },
                { label: "Username", value: `@${user.username}` },
                { label: "Role", value: ROLE_LABELS[user.role] },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Change password" icon={<KeyRound className="size-5" />} />
          <div className="p-5">
            <ChangePasswordForm />
          </div>
        </Card>
      </div>
    </>
  );
}
