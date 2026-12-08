import type { Metadata } from "next";
import { Accessibility, KeyRound, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { ROLE_LABELS } from "@/lib/constants";
import { Card, CardHeader, DefinitionList, PageHeader } from "@/components/ui/misc";
import { ChangePasswordForm } from "@/components/forms/change-password-form";
import { AccessibilitySettings } from "@/components/preferences-controls";
import { getPreferences } from "@/lib/i18n/server";
import { makeT } from "@/lib/i18n";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireUser();
  const prefs = await getPreferences();
  const t = makeT(prefs.locale);
  return (
    <>
      <PageHeader title={t("My account")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("Profile")} icon={<UserRound className="size-5" />} />
          <div className="p-5">
            <DefinitionList
              items={[
                { label: t("Full name"), value: user.fullName },
                { label: t("Username"), value: <span dir="ltr">@{user.username}</span> },
                { label: t("Role"), value: t(ROLE_LABELS[user.role]) },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title={t("Change password")} icon={<KeyRound className="size-5" />} />
          <div className="p-5">
            <ChangePasswordForm />
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader
            title={t("Accessibility & language")}
            description={t("Make the screen easier to read. Changes apply straight away.")}
            icon={<Accessibility className="size-5" />}
          />
          <div className="p-5">
            <AccessibilitySettings textSize={prefs.textSize} contrast={prefs.contrast} />
          </div>
        </Card>
      </div>
    </>
  );
}
