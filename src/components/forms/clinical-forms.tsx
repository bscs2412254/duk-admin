"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save, Upload } from "lucide-react";
import {
  createBillAction,
  createBmiAction,
  createMedicineAction,
  createRecordAction,
  updateBillAction,
  updateBmiAction,
  updateMedicineAction,
  updateRecordAction,
  uploadAttachmentAction,
} from "@/actions/clinical";
import { useActionForm } from "@/components/use-action-form";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { BILL_CATEGORIES, BILL_STATUSES, PAID_BY } from "@/lib/constants";
import { enumLabel } from "@/lib/i18n";
import { useT } from "@/components/i18n-provider";
import { BMI_DISCLAIMER } from "@/lib/bmi";

function Actions({ pending, onCancel, label = "Save" }: { pending: boolean; onCancel: () => void; label?: string }) {
  const t = useT();
  return (
    <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
      <Button variant="outline" onClick={onCancel} disabled={pending}>
        {t("Cancel")}
      </Button>
      <Button type="submit" loading={pending} icon={<Save className="size-4" />}>
        {t(label)}
      </Button>
    </div>
  );
}

// ---------------- Medical record ----------------

export interface DoctorOption {
  id: string;
  name: string;
  specialty: string;
  hospital: string;
}

export interface RecordValues {
  recordDate: string;
  doctorId: string;
  doctorName: string;
  hospital: string;
  diagnosis: string;
  symptoms: string;
  treatment: string;
  testsOrdered: string;
  notes: string;
}

export function RecordForm({ patientId, recordId, initial, doctors, today, onDone }: { patientId: string; recordId?: string; initial?: RecordValues; doctors: DoctorOption[]; today: string; onDone: () => void }) {
  const [doctorId, setDoctorId] = useState(initial?.doctorId ?? "");
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>(
    (input) => (recordId ? updateRecordAction(recordId, input) : createRecordAction(patientId, input)),
    { onSuccess: onDone },
  );
  const v = initial;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      {recordId && <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">{t("Saving creates a new version. The previous version is kept in the record history.")}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" name="recordDate" error={errors.recordDate} required>
          <Input type="date" name="recordDate" defaultValue={v?.recordDate ?? today} max={today} required error={errors.recordDate} />
        </Field>
        <Field label="Doctor" name="doctorId" error={errors.doctorId}>
          <Select name="doctorId" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">{t("Other (type the name)…")}</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {d.specialty}
              </option>
            ))}
          </Select>
        </Field>
        {!doctorId && (
          <Field label="Doctor name" name="doctorName" error={errors.doctorName} required>
            <Input name="doctorName" defaultValue={v?.doctorName} maxLength={120} error={errors.doctorName} />
          </Field>
        )}
        <Field label="Hospital / clinic" name="hospital" error={errors.hospital} hint={doctorId ? "Leave empty to use the doctor's hospital." : undefined}>
          <Input name="hospital" defaultValue={v?.hospital} maxLength={200} error={errors.hospital} />
        </Field>
        <Field label="Diagnosis" name="diagnosis" error={errors.diagnosis} required className="sm:col-span-2">
          <Input name="diagnosis" defaultValue={v?.diagnosis} required maxLength={500} error={errors.diagnosis} />
        </Field>
        <Field label="Symptoms / notes from visit" name="symptoms" error={errors.symptoms} className="sm:col-span-2">
          <Textarea name="symptoms" defaultValue={v?.symptoms} error={errors.symptoms} />
        </Field>
        <Field label="Treatment given" name="treatment" error={errors.treatment}>
          <Textarea name="treatment" rows={2} defaultValue={v?.treatment} error={errors.treatment} />
        </Field>
        <Field label="Tests ordered" name="testsOrdered" error={errors.testsOrdered}>
          <Textarea name="testsOrdered" rows={2} defaultValue={v?.testsOrdered} error={errors.testsOrdered} />
        </Field>
        <Field label="Additional notes" name="notes" error={errors.notes} className="sm:col-span-2">
          <Textarea name="notes" rows={2} defaultValue={v?.notes} error={errors.notes} />
        </Field>
      </div>
      <Actions pending={pending} onCancel={onDone} label={recordId ? "Save new version" : "Save record"} />
    </form>
  );
}

// ---------------- Medicine ----------------

export interface MedicineValues {
  name: string;
  dose: string;
  frequency: string;
  startDate: string;
  endDate: string;
  prescribedBy: string;
  notes: string;
  quantityInStock: string;
  lowStockThreshold: string;
}

const FREQUENCIES = ["Once daily", "Twice daily", "Three times daily", "Four times daily", "At bedtime", "Every 8 hours", "Once weekly", "As needed"];

export function MedicineForm({ patientId, medicineId, initial, today, onDone }: { patientId: string; medicineId?: string; initial?: MedicineValues; today: string; onDone: () => void }) {
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>(
    (input) => (medicineId ? updateMedicineAction(medicineId, input) : createMedicineAction(patientId, input)),
    { onSuccess: onDone },
  );
  const v = initial;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Medicine name" name="name" error={errors.name} required>
          <Input name="name" defaultValue={v?.name} required maxLength={120} error={errors.name} placeholder="e.g. Sodium valproate 200 mg" />
        </Field>
        <Field label="Dose" name="dose" error={errors.dose} required>
          <Input name="dose" defaultValue={v?.dose} required maxLength={100} error={errors.dose} placeholder="e.g. 1 tablet / 5 ml" />
        </Field>
        <Field label="Frequency" name="frequency" error={errors.frequency} required>
          <Input name="frequency" list="frequency-options" defaultValue={v?.frequency} required maxLength={100} error={errors.frequency} />
          <datalist id="frequency-options">
            {FREQUENCIES.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </Field>
        <Field label="Prescribing doctor" name="prescribedBy" error={errors.prescribedBy} required>
          <Input name="prescribedBy" defaultValue={v?.prescribedBy} required maxLength={120} error={errors.prescribedBy} />
        </Field>
        <Field label="Start date" name="startDate" error={errors.startDate} required>
          <Input type="date" name="startDate" defaultValue={v?.startDate ?? today} required error={errors.startDate} />
        </Field>
        <Field label="End date" name="endDate" error={errors.endDate} hint="Leave empty for ongoing medicines.">
          <Input type="date" name="endDate" defaultValue={v?.endDate} error={errors.endDate} />
        </Field>
        <Field label="Quantity in stock" name="quantityInStock" error={errors.quantityInStock} hint="Optional, for low-stock alerts.">
          <Input type="number" min={0} step={1} name="quantityInStock" defaultValue={v?.quantityInStock} error={errors.quantityInStock} />
        </Field>
        <Field label="Low-stock alert at" name="lowStockThreshold" error={errors.lowStockThreshold}>
          <Input type="number" min={0} step={1} name="lowStockThreshold" defaultValue={v?.lowStockThreshold} error={errors.lowStockThreshold} />
        </Field>
        <Field label="Notes" name="notes" error={errors.notes} className="sm:col-span-2">
          <Textarea name="notes" rows={2} defaultValue={v?.notes} error={errors.notes} placeholder="e.g. Give after meals" />
        </Field>
      </div>
      <Actions pending={pending} onCancel={onDone} />
    </form>
  );
}

// ---------------- BMI ----------------

export interface BmiValues {
  measuredOn: string;
  heightCm: string;
  weightKg: string;
  notes: string;
}

export function BmiForm({ patientId, bmiId, initial, today, onDone }: { patientId: string; bmiId?: string; initial?: BmiValues; today: string; onDone: () => void }) {
  const [h, setH] = useState(initial?.heightCm ?? "");
  const [w, setW] = useState(initial?.weightKg ?? "");
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>(
    (input) => (bmiId ? updateBmiAction(bmiId, input) : createBmiAction(patientId, input)),
    { onSuccess: onDone },
  );
  const hn = Number(h);
  const wn = Number(w);
  const preview = hn > 0 && wn > 0 ? Math.round((wn / (hn / 100) ** 2) * 10) / 10 : null;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date measured" name="measuredOn" error={errors.measuredOn} required>
          <Input type="date" name="measuredOn" defaultValue={initial?.measuredOn ?? today} max={today} required error={errors.measuredOn} />
        </Field>
        <Field label="Height (cm)" name="heightCm" error={errors.heightCm} required>
          <Input type="number" step="0.1" min={40} max={250} name="heightCm" value={h} onChange={(e) => setH(e.target.value)} required error={errors.heightCm} />
        </Field>
        <Field label="Weight (kg)" name="weightKg" error={errors.weightKg} required>
          <Input type="number" step="0.1" min={2} max={300} name="weightKg" value={w} onChange={(e) => setW(e.target.value)} required error={errors.weightKg} />
        </Field>
        <Field label="Notes" name="notes" error={errors.notes} className="sm:col-span-3">
          <Input name="notes" defaultValue={initial?.notes} maxLength={500} error={errors.notes} />
        </Field>
      </div>
      <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
        <p>
          {t("BMI = weight (kg) ÷ height (m)²")}{preview !== null && Number.isFinite(preview) && <strong className="ms-2 text-slate-900">= {preview}</strong>}
        </p>
        <p className="mt-1 text-xs">
          {t("The category is worked out on saving: adult categories from 18 years, WHO BMI-for-age percentiles for children.")} {t(BMI_DISCLAIMER)}
        </p>
      </div>
      <Actions pending={pending} onCancel={onDone} />
    </form>
  );
}

// ---------------- Bill ----------------

export interface BillValues {
  billDate: string;
  description: string;
  category: string;
  amount: string;
  paidBy: string;
  status: string;
  notes: string;
}

export function BillForm({ patientId, billId, initial, today, onDone }: { patientId: string; billId?: string; initial?: BillValues; today: string; onDone: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [receipt, setReceipt] = useState<File | null>(null);
  const t = useT();
  const { onSubmit, pending, errors, formError } = useActionForm<unknown>(
    (input) => (billId ? updateBillAction(billId, input) : createBillAction(patientId, input)),
    {
      onSuccess: async (data) => {
        const id = billId ?? (data as { id: string } | undefined)?.id;
        if (receipt && id) {
          const fd = new FormData();
          fd.set("patientId", patientId);
          fd.set("kind", "RECEIPT");
          fd.set("billId", id);
          fd.set("title", "Receipt");
          fd.set("file", receipt);
          const res = await uploadAttachmentAction(fd);
          if (!res.ok) toast.error(t("Bill saved, but the receipt was not uploaded: {error}", { error: t(res.error) }));
          router.refresh();
        }
        onDone();
      },
    },
  );
  const v = initial;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bill date" name="billDate" error={errors.billDate} required>
          <Input type="date" name="billDate" defaultValue={v?.billDate ?? today} max={today} required error={errors.billDate} />
        </Field>
        <Field label="Amount (Rs)" name="amount" error={errors.amount} required>
          <Input type="number" min={1} step="0.01" name="amount" defaultValue={v?.amount} required error={errors.amount} />
        </Field>
        <Field label="Description" name="description" error={errors.description} required className="sm:col-span-2">
          <Input name="description" defaultValue={v?.description} required maxLength={300} error={errors.description} placeholder="e.g. Neurologist consultation fee" />
        </Field>
        <Field label="Category" name="category" error={errors.category} required>
          <Select name="category" defaultValue={v?.category ?? "DOCTOR_FEE"} error={errors.category}>
            {BILL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {enumLabel(t, c)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Paid by" name="paidBy" error={errors.paidBy} required>
          <Select name="paidBy" defaultValue={v?.paidBy ?? "CENTRE"} error={errors.paidBy}>
            {PAID_BY.map((c) => (
              <option key={c} value={c}>
                {enumLabel(t, c)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Payment status" name="status" error={errors.status} required>
          <Select name="status" defaultValue={v?.status ?? "PAID"} error={errors.status}>
            {BILL_STATUSES.map((c) => (
              <option key={c} value={c}>
                {enumLabel(t, c)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Receipt photo / scan" name="receipt" hint="Optional. PDF, JPG, PNG or WebP, up to 2 MB.">
          <Input type="file" name="receipt" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className="file:me-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm" />
        </Field>
        <Field label="Notes" name="notes" error={errors.notes} className="sm:col-span-2">
          <Textarea name="notes" rows={2} defaultValue={v?.notes} error={errors.notes} />
        </Field>
      </div>
      <Actions pending={pending} onCancel={onDone} />
    </form>
  );
}

// ---------------- Upload ----------------

export function UploadForm({ patientId, kind = "DOCUMENT", medicalRecordId, billId, onDone }: { patientId: string; kind?: string; medicalRecordId?: string; billId?: string; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();
  const t = useT();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("patientId", patientId);
    if (medicalRecordId) fd.set("medicalRecordId", medicalRecordId);
    if (billId) fd.set("billId", billId);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Please choose a file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("File is too large. The maximum size is 2 MB.");
      return;
    }
    setError(null);
    start(async () => {
      const res = await uploadAttachmentAction(fd);
      if (res.ok) {
        toast.success("File uploaded");
        router.refresh();
        onDone();
      } else setError(res.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" name="kind">
          <Select name="kind" defaultValue={kind}>
            <option value="DOCUMENT">{t("Document")}</option>
            <option value="RECORD">{t("Medical report")}</option>
            <option value="RECEIPT">{t("Receipt")}</option>
            <option value="PHOTO">{t("Patient photo")}</option>
          </Select>
        </Field>
        <Field label="Title" name="title">
          <Input name="title" maxLength={120} placeholder="e.g. Blood test report" />
        </Field>
        <Field label="File" name="file" required hint="PDF, JPG, PNG or WebP, up to 2 MB." className="sm:col-span-2">
          <Input type="file" name="file" required accept="application/pdf,image/jpeg,image/png,image/webp" className="file:me-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm" />
        </Field>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          {t("Cancel")}
        </Button>
        <Button type="submit" loading={pending} icon={<Upload className="size-4" />}>
          {t("Upload")}
        </Button>
      </div>
    </form>
  );
}
