"use client";

import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { changePasswordAction } from "@/actions/auth";
import { useActionForm } from "@/components/use-action-form";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { useT } from "@/components/i18n-provider";

export function ChangePasswordForm({ redirectOnSuccess }: { redirectOnSuccess?: boolean }) {
  const router = useRouter();
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm(changePasswordAction, {
    onSuccess: (data) => {
      if (redirectOnSuccess && data) router.replace(data.redirectTo);
    },
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <Field label="Current password" name="currentPassword" error={errors.currentPassword} required>
        <Input name="currentPassword" type="password" autoComplete="current-password" required error={errors.currentPassword} />
      </Field>
      <Field label="New password" name="newPassword" error={errors.newPassword} hint="At least 8 characters, with letters and numbers." required>
        <Input name="newPassword" type="password" autoComplete="new-password" required minLength={8} error={errors.newPassword} />
      </Field>
      <Field label="Confirm new password" name="confirmPassword" error={errors.confirmPassword} required>
        <Input name="confirmPassword" type="password" autoComplete="new-password" required error={errors.confirmPassword} />
      </Field>
      <Button type="submit" className="w-full" loading={pending} icon={<KeyRound className="size-4" />}>
        {t("Change password")}
      </Button>
    </form>
  );
}
