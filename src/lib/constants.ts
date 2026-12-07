/** Shared option lists (safe to import from client components). */

export const ROLES = ["ADMIN", "STAFF", "VIEWER"] as const;
export type RoleName = (typeof ROLES)[number];

export const ROLE_LABELS: Record<RoleName, string> = {
  ADMIN: "Admin (full access)",
  STAFF: "Staff (add & edit, no delete)",
  VIEWER: "Viewer (read-only)",
};

export const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
export const PATIENT_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export const APPOINTMENT_STATUSES = ["SCHEDULED", "COMPLETED", "MISSED", "RESCHEDULED", "CANCELLED"] as const;
export const PAID_BY = ["CENTRE", "GUARDIAN", "DONOR", "OTHER"] as const;
export const BILL_STATUSES = ["PAID", "UNPAID", "PARTIAL"] as const;
export const BILL_CATEGORIES = ["DOCTOR_FEE", "LAB_TEST", "MEDICINE", "HOSPITAL", "THERAPY", "OTHER"] as const;
export const ATTACHMENT_KINDS = ["RECORD", "RECEIPT", "PHOTO", "DOCUMENT"] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const CONDITION_CATEGORIES = [
  "Intellectual disability",
  "Down syndrome",
  "Autism spectrum disorder",
  "Cerebral palsy",
  "Epilepsy",
  "Global developmental delay",
  "Multiple disabilities",
  "Other",
] as const;

export const REMINDER_LEAD_OPTIONS = [
  { value: 10080, label: "1 week before" },
  { value: 2880, label: "2 days before" },
  { value: 1440, label: "1 day before" },
  { value: 240, label: "4 hours before" },
  { value: 120, label: "2 hours before" },
  { value: 60, label: "1 hour before" },
  { value: 30, label: "30 minutes before" },
] as const;

export const ATTACHMENT_MAX_BYTES = 2 * 1024 * 1024;
export const ATTACHMENT_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

export const PAGE_SIZE = 15;
