"use client";

import { useState } from "react";
import { CalendarClock, ClipboardCheck, Upload } from "lucide-react";
import { FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  BillForm,
  BmiForm,
  MedicineForm,
  RecordForm,
  UploadForm,
  type BillValues,
  type BmiValues,
  type DoctorOption,
  type MedicineValues,
  type RecordValues,
} from "@/components/forms/clinical-forms";
import { useT } from "@/components/i18n-provider";
import { AppointmentForm, OutcomeForm, RescheduleForm, type AppointmentValues } from "@/components/forms/appointment-forms";

/*
 * Client wrappers that open each form in a modal. Server components render these with
 * plain serialisable props (ids, initial values, option lists).
 */

export function RecordDialogButton(props: { patientId: string; recordId?: string; initial?: RecordValues; doctors: DoctorOption[]; today: string }) {
  return (
    <FormDialog title={props.recordId ? "Edit medical record" : "Add medical record"} mode={props.recordId ? "edit" : "create"} triggerLabel={props.recordId ? "Edit" : "Add record"} triggerSize={props.recordId ? "sm" : "md"}>
      {(close) => <RecordForm {...props} onDone={close} />}
    </FormDialog>
  );
}

export function MedicineDialogButton(props: { patientId: string; medicineId?: string; initial?: MedicineValues; today: string }) {
  return (
    <FormDialog title={props.medicineId ? "Edit medicine" : "Add medicine"} mode={props.medicineId ? "edit" : "create"} triggerLabel={props.medicineId ? "Edit" : "Add medicine"} triggerSize={props.medicineId ? "sm" : "md"} iconOnly={Boolean(props.medicineId)}>
      {(close) => <MedicineForm {...props} onDone={close} />}
    </FormDialog>
  );
}

export function BmiDialogButton(props: { patientId: string; bmiId?: string; initial?: BmiValues; today: string }) {
  return (
    <FormDialog title={props.bmiId ? "Edit measurement" : "Add BMI measurement"} mode={props.bmiId ? "edit" : "create"} triggerLabel={props.bmiId ? "Edit" : "Add measurement"} size="md" triggerSize={props.bmiId ? "sm" : "md"} iconOnly={Boolean(props.bmiId)}>
      {(close) => <BmiForm {...props} onDone={close} />}
    </FormDialog>
  );
}

export function BillDialogButton(props: { patientId: string; billId?: string; initial?: BillValues; today: string }) {
  return (
    <FormDialog title={props.billId ? "Edit bill" : "Add medical bill"} mode={props.billId ? "edit" : "create"} triggerLabel={props.billId ? "Edit" : "Add bill"} triggerSize={props.billId ? "sm" : "md"} iconOnly={Boolean(props.billId)}>
      {(close) => <BillForm {...props} onDone={close} />}
    </FormDialog>
  );
}

export function UploadDialogButton(props: { patientId: string; kind?: string; medicalRecordId?: string; billId?: string; label?: string; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  return (
    <>
      <Button variant={props.small ? "ghost" : "primary"} size={props.small ? "sm" : "md"} icon={<Upload className="size-4" />} onClick={() => setOpen(true)}>
        {t(props.label ?? "Upload file")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("Upload file")} size="md">
        {open && <UploadForm {...props} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

export function AppointmentDialogButton(props: {
  appointmentId?: string;
  initial?: Partial<AppointmentValues>;
  doctors: DoctorOption[];
  patients?: { id: string; fullName: string; patientCode: string }[];
  minDateTime: string;
  label?: string;
}) {
  const edit = Boolean(props.appointmentId);
  return (
    <FormDialog title={edit ? "Edit appointment" : "Book appointment"} mode={edit ? "edit" : "create"} triggerLabel={props.label ?? (edit ? "Edit" : "Book appointment")} triggerSize={edit ? "sm" : "md"} iconOnly={edit}>
      {(close) => <AppointmentForm {...props} onDone={close} />}
    </FormDialog>
  );
}

/** Record the visit outcome, then optionally book the next appointment straight away (report §6.4). */
export function OutcomeDialogButton(props: {
  appointmentId: string;
  status: string;
  visitNotes: string;
  next: Partial<AppointmentValues>;
  doctors: DoctorOption[];
  minDateTime: string;
}) {
  const [mode, setMode] = useState<"closed" | "outcome" | "next">("closed");
  const t = useT();
  return (
    <>
      <Button variant="outline" size="sm" icon={<ClipboardCheck className="size-4" />} onClick={() => setMode("outcome")}>
        {t("Outcome")}
      </Button>
      <Dialog open={mode === "outcome"} onClose={() => setMode("closed")} title={t("Record visit outcome")} size="md">
        {mode === "outcome" && (
          <OutcomeForm appointmentId={props.appointmentId} initialStatus={props.status} initialNotes={props.visitNotes} onDone={() => setMode("closed")} onBookNext={() => setMode("next")} />
        )}
      </Dialog>
      <Dialog open={mode === "next"} onClose={() => setMode("closed")} title={t("Book next appointment")} size="lg">
        {mode === "next" && <AppointmentForm initial={props.next} doctors={props.doctors} minDateTime={props.minDateTime} onDone={() => setMode("closed")} />}
      </Dialog>
    </>
  );
}

export function RescheduleDialogButton(props: { appointmentId: string; current: string; minDateTime: string }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  return (
    <>
      <Button variant="ghost" size="sm" icon={<CalendarClock className="size-4" />} onClick={() => setOpen(true)}>
        {t("Reschedule")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("Reschedule appointment")} size="md">
        {open && <RescheduleForm {...props} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}
