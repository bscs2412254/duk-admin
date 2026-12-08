"use client";

import { Save } from "lucide-react";
import { createDoctorAction, createUserAction, resetUserPasswordAction, updateDoctorAction, updateUserAction } from "@/actions/admin";
import { useActionForm } from "@/components/use-action-form";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { useT } from "@/components/i18n-provider";

function Actions({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  const t = useT();
  return (
    <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
      <Button variant="outline" onClick={onCancel} disabled={pending}>
        {t("Cancel")}
      </Button>
      <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
        {t("Save")}
      </Button>
    </div>
  );
}

// ---------------- Doctors ----------------

export interface DoctorValues {
  name: string;
  specialty: string;
  hospital: string;
  phone: string;
  active: boolean;
}

function DoctorForm({ doctorId, initial, onDone }: { doctorId?: string; initial?: DoctorValues; onDone: () => void }) {
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>((input) => (doctorId ? updateDoctorAction(doctorId, { ...input, active: input.active === "on" }) : createDoctorAction(input)), {
    onSuccess: onDone,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" error={errors.name} required>
          <Input name="name" defaultValue={initial?.name} required maxLength={120} error={errors.name} placeholder="Dr. …" />
        </Field>
        <Field label="Specialty" name="specialty" error={errors.specialty} required>
          <Input name="specialty" defaultValue={initial?.specialty} required maxLength={120} error={errors.specialty} placeholder="e.g. Neurologist" />
        </Field>
        <Field label="Hospital / clinic" name="hospital" error={errors.hospital} required>
          <Input name="hospital" defaultValue={initial?.hospital} required maxLength={200} error={errors.hospital} />
        </Field>
        <Field label="Phone" name="phone" error={errors.phone}>
          <Input type="tel" name="phone" defaultValue={initial?.phone} error={errors.phone} placeholder="042-35761234" />
        </Field>
      </div>
      {doctorId && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="size-4 accent-brand-600" />
          {t("Active (shown when booking appointments)")}
        </label>
      )}
      <Actions pending={pending} onCancel={onDone} />
    </form>
  );
}

export function DoctorDialogButton(props: { doctorId?: string; initial?: DoctorValues }) {
  const edit = Boolean(props.doctorId);
  return (
    <FormDialog title={edit ? "Edit doctor" : "Add doctor"} mode={edit ? "edit" : "create"} triggerLabel={edit ? "Edit" : "Add doctor"} size="md" triggerSize={edit ? "sm" : "md"} iconOnly={edit}>
      {(close) => <DoctorForm {...props} onDone={close} />}
    </FormDialog>
  );
}

// ---------------- Users ----------------

export interface UserValues {
  email: string;
  fullName: string;
  role: string;
  active: boolean;
}

function UserForm({ userId, initial, onDone }: { userId?: string; initial?: UserValues; onDone: () => void }) {
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>((input) => (userId ? updateUserAction(userId, { ...input, active: input.active === "on" }) : createUserAction(input)), {
    onSuccess: onDone,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        {!userId && (
          <Field label="Username" name="username" error={errors.username} required hint="Lowercase letters, numbers, dot, dash.">
            <Input name="username" required autoComplete="off" error={errors.username} />
          </Field>
        )}
        <Field label="Full name" name="fullName" error={errors.fullName} required>
          <Input name="fullName" defaultValue={initial?.fullName} required error={errors.fullName} />
        </Field>
        <Field label="Email" name="email" error={errors.email} required>
          <Input type="email" name="email" defaultValue={initial?.email} required error={errors.email} />
        </Field>
        <Field label="Role" name="role" error={errors.role} required>
          <Select name="role" defaultValue={initial?.role ?? "STAFF"} error={errors.role}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(ROLE_LABELS[r])}
              </option>
            ))}
          </Select>
        </Field>
        {!userId && (
          <Field label="Temporary password" name="password" error={errors.password} required hint="The user must change it at first login.">
            <Input type="text" name="password" required autoComplete="new-password" error={errors.password} />
          </Field>
        )}
      </div>
      {userId && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="size-4 accent-brand-600" />
          {t("Account active (can log in)")}
        </label>
      )}
      <Actions pending={pending} onCancel={onDone} />
    </form>
  );
}

export function UserDialogButton(props: { userId?: string; initial?: UserValues }) {
  const edit = Boolean(props.userId);
  return (
    <FormDialog title={edit ? "Edit user" : "Add user"} mode={edit ? "edit" : "create"} triggerLabel={edit ? "Edit" : "Add user"} size="md" triggerSize={edit ? "sm" : "md"} iconOnly={edit}>
      {(close) => <UserForm {...props} onDone={close} />}
    </FormDialog>
  );
}

function ResetPasswordForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm((input) => resetUserPasswordAction(userId, input), { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <p className="text-sm text-slate-600">{t("Set a temporary password. The account is unlocked and the user must choose a new password at next login.")}</p>
      <Field label="Temporary password" name="password" error={errors.password} required>
        <Input type="text" name="password" required autoComplete="new-password" error={errors.password} />
      </Field>
      <Actions pending={pending} onCancel={onDone} />
    </form>
  );
}

export function ResetPasswordDialogButton({ userId, username }: { userId: string; username: string }) {
  const t = useT();
  return (
    <FormDialog title={t("Reset password for @{username}", { username })} mode="edit" triggerLabel="Reset password" size="sm" triggerSize="sm" triggerVariant="ghost">
      {(close) => <ResetPasswordForm userId={userId} onDone={close} />}
    </FormDialog>
  );
}
