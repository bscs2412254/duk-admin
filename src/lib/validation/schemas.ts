import { z } from "zod";
import {
  APPOINTMENT_STATUSES,
  BILL_CATEGORIES,
  BILL_STATUSES,
  BLOOD_GROUPS,
  GENDERS,
  PAID_BY,
  PATIENT_STATUSES,
  ROLES,
} from "@/lib/constants";
import { parseDateOnly, parseDateTime, todayDateOnly } from "@/lib/dates";

/**
 * Validation schemas shared by the browser forms, the server actions and the REST API,
 * so every input is validated with the same rules on both sides (report §10, §11).
 */

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v === null ? undefined : v);

export const requiredText = (label: string, max = 200) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);

export const optionalText = (max = 2000) =>
  z
    .preprocess(emptyToUndefined, z.string().trim().max(max, `Must be at most ${max} characters`).optional())
    .transform((v) => v ?? null);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const dateOnly = (label: string) =>
  z
    .preprocess(
      (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : emptyToUndefined(v)),
      z.string({ error: `${label} is required` }).regex(DATE_RE, `${label} must be a valid date`),
    )
    .transform((v, ctx) => {
      try {
        return parseDateOnly(v);
      } catch {
        ctx.addIssue({ code: "custom", message: `${label} must be a valid date` });
        return z.NEVER;
      }
    });

const optionalDateOnly = (label: string) =>
  z
    .preprocess(emptyToUndefined, z.string().regex(DATE_RE, `${label} must be a valid date`).optional())
    .transform((v) => (v ? parseDateOnly(v) : null));

export const dateTime = (label: string) =>
  z
    .preprocess(
      (v) => (v instanceof Date ? v.toISOString() : emptyToUndefined(v)),
      z.string({ error: `${label} is required` }),
    )
    .transform((v, ctx) => {
      try {
        return parseDateTime(v);
      } catch {
        ctx.addIssue({ code: "custom", message: `${label} must be a valid date and time` });
        return z.NEVER;
      }
    });

const number = (label: string, min: number, max: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label} is required` })
      .refine(Number.isFinite, `${label} must be a number`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`),
  );

const optionalInt = (label: string) =>
  z
    .preprocess(emptyToUndefined, z.coerce.number().int(`${label} must be a whole number`).min(0, `${label} cannot be negative`).optional())
    .transform((v) => (v === undefined ? null : v));

/** Pakistani phone numbers: 03XXXXXXXXX, +923XXXXXXXXX, or landlines like 042XXXXXXX. */
const PHONE_RE = /^(\+92|0092|0)\d{9,10}$/;
export const phone = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .transform((v) => v.replace(/[\s-()]/g, ""))
    .refine((v) => v.length > 0, `${label} is required`)
    .refine((v) => PHONE_RE.test(v), `${label} must be a valid phone number, e.g. 0300-1234567`);

const optionalPhone = (label: string) =>
  z
    .preprocess(emptyToUndefined, z.string().optional())
    .transform((v) => (v ? v.replace(/[\s-()]/g, "") : null))
    .refine((v) => v === null || PHONE_RE.test(v), `${label} must be a valid phone number, e.g. 0300-1234567`);

const notInFuture = (d: Date) => d.getTime() <= todayDateOnly().getTime();

// ---------- Auth ----------

export const loginSchema = z.object({
  username: requiredText("Username or email", 120),
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200),
});

export const passwordRules = z
  .string({ error: "New password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(100, "Password must be at most 100 characters")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must contain letters and numbers");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: "Current password is required" }).min(1, "Current password is required"),
    newPassword: passwordRules,
    confirmPassword: z.string({ error: "Please confirm the new password" }),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" })
  .refine((d) => d.newPassword !== d.currentPassword, { path: ["newPassword"], message: "Choose a password different from the current one" });

// ---------- Users ----------

export const userCreateSchema = z.object({
  username: z
    .string({ error: "Username is required" })
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "Username must be 3-30 characters: letters, numbers, dot, dash or underscore"),
  email: z.string({ error: "Email is required" }).trim().toLowerCase().email("Enter a valid email address"),
  fullName: requiredText("Full name", 120),
  role: z.enum(ROLES, { error: "Choose a role" }),
  password: passwordRules,
});

export const userUpdateSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  fullName: requiredText("Full name", 120),
  role: z.enum(ROLES, { error: "Choose a role" }),
  active: z.preprocess((v) => v === true || v === "true" || v === "on", z.boolean()),
});

export const resetPasswordSchema = z.object({ password: passwordRules });

// ---------- Patients ----------

export const patientSchema = z.object({
  fullName: requiredText("Full name", 120),
  dob: dateOnly("Date of birth")
    .refine(notInFuture, "Date of birth cannot be in the future")
    .refine((d) => d.getUTCFullYear() >= 1900, "Date of birth looks incorrect"),
  gender: z.enum(GENDERS, { error: "Choose a gender" }),
  admissionDate: dateOnly("Admission date").refine(notInFuture, "Admission date cannot be in the future"),
  guardianName: requiredText("Guardian name", 120),
  guardianPhone: phone("Guardian contact number"),
  address: requiredText("Address", 300),
  emergencyContactName: optionalText(120),
  emergencyContactPhone: optionalPhone("Emergency contact number"),
  conditionCategory: requiredText("Condition category", 100),
  bloodGroup: z
    .preprocess(emptyToUndefined, z.enum(BLOOD_GROUPS, { error: "Choose a valid blood group" }).optional())
    .transform((v) => v ?? null),
  allergies: optionalText(500),
  notes: optionalText(2000),
  status: z.enum(PATIENT_STATUSES).default("ACTIVE"),
});
export type PatientInput = z.infer<typeof patientSchema>;

export const patientListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  sort: z.enum(["name", "code", "admissionDate", "nextAppointment"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
  status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).default("ACTIVE"),
  condition: z.string().trim().max(100).optional(),
  doctorId: z.string().trim().max(50).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
});
export type PatientListQuery = z.infer<typeof patientListQuerySchema>;

// ---------- Doctors ----------

export const doctorSchema = z.object({
  name: requiredText("Doctor name", 120),
  specialty: requiredText("Specialty", 120),
  hospital: requiredText("Hospital / clinic", 200),
  phone: optionalPhone("Phone"),
  active: z.preprocess((v) => (v === undefined ? true : v === true || v === "true" || v === "on"), z.boolean()),
});

// ---------- Medical records ----------

export const medicalRecordSchema = z.object({
  recordDate: dateOnly("Record date").refine(notInFuture, "Record date cannot be in the future"),
  doctorId: optionalText(50),
  doctorName: optionalText(120),
  hospital: optionalText(200),
  diagnosis: requiredText("Diagnosis", 500),
  symptoms: optionalText(2000),
  treatment: optionalText(2000),
  testsOrdered: optionalText(1000),
  notes: optionalText(4000),
});

// ---------- Appointments ----------

const leadTimes = z
  .preprocess(
    (v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]),
    z.array(z.coerce.number().int().min(0).max(60 * 24 * 30)),
  )
  .transform((arr) => [...new Set(arr)].sort((a, b) => b - a));

export const appointmentSchema = z.object({
  patientId: requiredText("Patient", 50),
  doctorId: requiredText("Doctor", 50),
  appointmentAt: dateTime("Date and time"),
  location: requiredText("Hospital / clinic", 200),
  reason: requiredText("Reason for visit", 500),
  remindBeforeMinutes: leadTimes,
  previousAppointmentId: optionalText(50),
});

export const appointmentUpdateSchema = z
  .object({
    doctorId: z.string().trim().min(1).max(50),
    appointmentAt: dateTime("Date and time"),
    location: requiredText("Hospital / clinic", 200),
    reason: requiredText("Reason for visit", 500),
    remindBeforeMinutes: leadTimes,
    status: z.enum(APPOINTMENT_STATUSES),
    visitNotes: optionalText(4000),
  })
  .partial();

export const appointmentListQuerySchema = z.object({
  status: z.enum([...APPOINTMENT_STATUSES, "ALL", "MISSED_PENDING"]).default("ALL"),
  from: z.string().optional(),
  to: z.string().optional(),
  doctorId: z.string().optional(),
  patientId: z.string().optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
});

// ---------- Medicines ----------

export const medicineSchema = z
  .object({
    name: requiredText("Medicine name", 120),
    dose: requiredText("Dose", 100),
    frequency: requiredText("Frequency", 100),
    startDate: dateOnly("Start date"),
    endDate: optionalDateOnly("End date"),
    prescribedBy: requiredText("Prescribing doctor", 120),
    notes: optionalText(1000),
    quantityInStock: optionalInt("Quantity in stock"),
    lowStockThreshold: optionalInt("Low-stock threshold"),
  })
  .refine((d) => !d.endDate || d.endDate.getTime() >= d.startDate.getTime(), {
    path: ["endDate"],
    message: "End date cannot be before the start date",
  });

// ---------- Bills ----------

export const billSchema = z.object({
  billDate: dateOnly("Bill date").refine(notInFuture, "Bill date cannot be in the future"),
  description: requiredText("Description", 300),
  category: z.enum(BILL_CATEGORIES, { error: "Choose a category" }),
  amount: number("Amount", 1, 10_000_000).transform((v) => Math.round(v * 100) / 100),
  paidBy: z.enum(PAID_BY, { error: "Choose who paid" }),
  status: z.enum(BILL_STATUSES, { error: "Choose a payment status" }),
  notes: optionalText(1000),
});

// ---------- BMI ----------

export const bmiSchema = z.object({
  measuredOn: dateOnly("Measurement date").refine(notInFuture, "Measurement date cannot be in the future"),
  heightCm: number("Height (cm)", 40, 250),
  weightKg: number("Weight (kg)", 2, 300),
  notes: optionalText(500),
});
