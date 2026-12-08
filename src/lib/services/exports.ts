import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { forbidden } from "@/lib/errors";
import { toCsv } from "@/lib/csv";
import { formatDateTime, toDateInput } from "@/lib/dates";
import { stripBidi } from "@/lib/format";
import { billWhere, type BillListFilter } from "@/lib/services/bills";

/**
 * Full JSON backup of every table (report §10 "automatic backups", adapted for serverless).
 * Password hashes are excluded. File contents are excluded to stay within serverless response
 * limits; file metadata is included and each file can be downloaded from the patient profile.
 */
export async function fullBackup(actor: Actor) {
  if (!can(actor.role, "admin")) throw forbidden();
  const [users, patients, doctors, medicalRecords, appointments, appointmentReminders, medicines, bills, bmiRecords, attachments, auditLogs] =
    await Promise.all([
      db.user.findMany({ omit: { passwordHash: true } }),
      db.patient.findMany({ orderBy: { seq: "asc" } }),
      db.doctor.findMany(),
      db.medicalRecord.findMany(),
      db.appointment.findMany(),
      db.appointmentReminder.findMany(),
      db.medicine.findMany(),
      db.bill.findMany(),
      db.bmiRecord.findMany(),
      db.attachment.findMany({ omit: { data: true } }),
      db.auditLog.findMany({ orderBy: { timestamp: "desc" }, take: 5000 }),
    ]);
  await audit(actor, "EXPORT", "Backup", null, { patients: patients.length });
  return {
    app: "DUK Admin Panel",
    exportedAt: new Date().toISOString(),
    exportedBy: actor.username,
    note: "Password hashes and file contents are not included.",
    counts: {
      users: users.length,
      patients: patients.length,
      doctors: doctors.length,
      medicalRecords: medicalRecords.length,
      appointments: appointments.length,
      medicines: medicines.length,
      bills: bills.length,
      bmiRecords: bmiRecords.length,
      attachments: attachments.length,
    },
    data: { users, patients, doctors, medicalRecords, appointments, appointmentReminders, medicines, bills, bmiRecords, attachments, auditLogs },
  };
}

export async function patientsCsv(actor: Actor) {
  if (!can(actor.role, "read")) throw forbidden();
  const rows = await db.patient.findMany({ where: { deletedAt: null }, orderBy: { seq: "asc" } });
  await audit(actor, "EXPORT", "Patient", null, { rows: rows.length, format: "csv" });
  return toCsv(
    ["Patient ID", "Full name", "Date of birth", "Gender", "Admission date", "Guardian", "Guardian phone", "Address", "Emergency contact", "Emergency phone", "Condition", "Blood group", "Allergies", "Status"],
    rows.map((p) => [
      p.patientCode,
      p.fullName,
      toDateInput(p.dob),
      p.gender,
      toDateInput(p.admissionDate),
      p.guardianName,
      p.guardianPhone,
      p.address,
      p.emergencyContactName,
      p.emergencyContactPhone,
      p.conditionCategory,
      p.bloodGroup,
      p.allergies,
      p.status,
    ]),
  );
}

export async function appointmentsCsv(actor: Actor, from?: Date, to?: Date) {
  if (!can(actor.role, "read")) throw forbidden();
  const rows = await db.appointment.findMany({
    where: { patient: { deletedAt: null }, ...(from || to ? { appointmentAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}) },
    include: { patient: { select: { patientCode: true, fullName: true } }, doctor: { select: { name: true, specialty: true } } },
    orderBy: { appointmentAt: "asc" },
  });
  await audit(actor, "EXPORT", "Appointment", null, { rows: rows.length, format: "csv" });
  return toCsv(
    ["Date & time", "Patient ID", "Patient", "Doctor", "Specialty", "Location", "Reason", "Status", "Visit notes"],
    rows.map((a) => [stripBidi(formatDateTime(a.appointmentAt)), a.patient.patientCode, a.patient.fullName, a.doctor.name, a.doctor.specialty, a.location, a.reason, a.status, a.visitNotes]),
  );
}

export async function billsCsv(actor: Actor, filter: BillListFilter) {
  if (!can(actor.role, "read")) throw forbidden();
  const rows = await db.bill.findMany({
    where: billWhere(filter),
    include: { patient: { select: { patientCode: true, fullName: true } } },
    orderBy: { billDate: "asc" },
  });
  await audit(actor, "EXPORT", "Bill", null, { rows: rows.length, format: "csv", filter: JSON.parse(JSON.stringify(filter)) });
  return toCsv(
    ["Bill date", "Patient ID", "Patient", "Description", "Category", "Amount (Rs)", "Paid by", "Status", "Notes"],
    rows.map((b) => [toDateInput(b.billDate), b.patient.patientCode, b.patient.fullName, b.description, b.category, Number(b.amount.toString()), b.paidBy, b.status, b.notes]),
  );
}
