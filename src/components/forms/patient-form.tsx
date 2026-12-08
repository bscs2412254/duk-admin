"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { createPatientAction, updatePatientAction } from "@/actions/patients";
import { uploadAttachmentAction } from "@/actions/clinical";
import { useActionForm } from "@/components/use-action-form";
import { useToast } from "@/components/ui/toast";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { BLOOD_GROUPS, CONDITION_CATEGORIES, GENDERS, PATIENT_STATUSES } from "@/lib/constants";
import { enumLabel } from "@/lib/i18n";
import { useT } from "@/components/i18n-provider";

export interface PatientFormValues {
  fullName: string;
  dob: string;
  gender: string;
  admissionDate: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  conditionCategory: string;
  bloodGroup: string;
  allergies: string;
  notes: string;
  status: string;
}

export function PatientForm({ patientId, initial, today }: { patientId?: string; initial?: PatientFormValues; today: string }) {
  const router = useRouter();
  const toast = useToast();
  const photoRef = useRef<HTMLInputElement>(null);
  const isEdit = Boolean(patientId);
  const t = useT();

  const { onSubmit, pending, errors, formError } = useActionForm(
    (input) => (patientId ? updatePatientAction(patientId, input) : createPatientAction(input)),
    {
      refresh: false,
      onSuccess: async (data) => {
        const id = patientId ?? (data as { id: string } | undefined)?.id;
        if (!id) return;
        const photo = photoRef.current?.files?.[0];
        if (photo) {
          const fd = new FormData();
          fd.set("patientId", id);
          fd.set("kind", "PHOTO");
          fd.set("title", "Patient photo");
          fd.set("file", photo);
          const res = await uploadAttachmentAction(fd);
          if (!res.ok) toast.error(t("Patient saved, but the photo was not uploaded: {error}", { error: t(res.error) }));
        }
        router.push(`/patients/${id}`);
        router.refresh();
      },
    },
  );

  const v = initial;
  const conditionList: string[] = [...CONDITION_CATEGORIES];
  if (v?.conditionCategory && !conditionList.includes(v.conditionCategory)) conditionList.unshift(v.conditionCategory);

  return (
    <form onSubmit={onSubmit} className="space-y-8" noValidate>
      <FormError message={formError} />

      <section>
        <h2 className="mb-4 text-base font-semibold text-slate-900">{t("Personal details")}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Full name" name="fullName" error={errors.fullName} required className="sm:col-span-2">
            <Input name="fullName" defaultValue={v?.fullName} required maxLength={120} error={errors.fullName} />
          </Field>
          <Field label="Gender" name="gender" error={errors.gender} required>
            <Select name="gender" defaultValue={v?.gender ?? ""} required error={errors.gender}>
              <option value="" disabled>
                {t("Select…")}
              </option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {enumLabel(t, g)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date of birth" name="dob" error={errors.dob} required hint="Used to choose the right BMI method (adult or WHO BMI-for-age).">
            <Input type="date" name="dob" defaultValue={v?.dob} max={today} required error={errors.dob} />
          </Field>
          <Field label="Admission date" name="admissionDate" error={errors.admissionDate} required>
            <Input type="date" name="admissionDate" defaultValue={v?.admissionDate ?? today} max={today} required error={errors.admissionDate} />
          </Field>
          <Field label="Blood group" name="bloodGroup" error={errors.bloodGroup}>
            <Select name="bloodGroup" defaultValue={v?.bloodGroup ?? ""} error={errors.bloodGroup}>
              <option value="">{t("Unknown")}</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-base font-semibold text-slate-900">{t("Medical")}</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Diagnosis / condition category" name="conditionCategory" error={errors.conditionCategory} required>
            <Select name="conditionCategory" defaultValue={v?.conditionCategory ?? ""} required error={errors.conditionCategory}>
              <option value="" disabled>
                {t("Select…")}
              </option>
              {conditionList.map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Known allergies" name="allergies" error={errors.allergies} hint="Leave empty if none are known.">
            <Input name="allergies" defaultValue={v?.allergies} maxLength={500} error={errors.allergies} placeholder="e.g. Penicillin, peanuts" />
          </Field>
          <Field label="Notes" name="notes" error={errors.notes} className="sm:col-span-2">
            <Textarea name="notes" defaultValue={v?.notes} maxLength={2000} error={errors.notes} placeholder="Care needs, behaviour notes, dietary needs…" />
          </Field>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-base font-semibold text-slate-900">{t("Guardian & emergency contact")}</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Guardian name" name="guardianName" error={errors.guardianName} required>
            <Input name="guardianName" defaultValue={v?.guardianName} required maxLength={120} error={errors.guardianName} />
          </Field>
          <Field label="Guardian contact number" name="guardianPhone" error={errors.guardianPhone} required hint="Format: 0300-1234567 or +923001234567">
            <Input type="tel" name="guardianPhone" defaultValue={v?.guardianPhone} required error={errors.guardianPhone} placeholder="0300-1234567" />
          </Field>
          <Field label="Address" name="address" error={errors.address} required className="sm:col-span-2">
            <Textarea name="address" rows={2} defaultValue={v?.address} required maxLength={300} error={errors.address} />
          </Field>
          <Field label="Emergency contact name" name="emergencyContactName" error={errors.emergencyContactName}>
            <Input name="emergencyContactName" defaultValue={v?.emergencyContactName} maxLength={120} error={errors.emergencyContactName} />
          </Field>
          <Field label="Emergency contact number" name="emergencyContactPhone" error={errors.emergencyContactPhone}>
            <Input type="tel" name="emergencyContactPhone" defaultValue={v?.emergencyContactPhone} error={errors.emergencyContactPhone} placeholder="0321-7654321" />
          </Field>
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <Field label={isEdit ? "Replace photo (optional)" : "Photo (optional)"} name="photo" hint="JPG, PNG or WebP, up to 2 MB.">
          <Input ref={photoRef} type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="file:me-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm" />
        </Field>
        {isEdit && (
          <Field label="Status" name="status" error={errors.status}>
            <Select name="status" defaultValue={v?.status ?? "ACTIVE"}>
              {PATIENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {enumLabel(t, s)}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </section>

      <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
        <LinkButton href={patientId ? `/patients/${patientId}` : "/patients"} variant="outline">
          {t("Cancel")}
        </LinkButton>
        <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
          {t(isEdit ? "Save changes" : "Save patient")}
        </Button>
      </div>
    </form>
  );
}
