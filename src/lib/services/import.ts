import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/auth/current-user";
import { can } from "@/lib/permissions";
import { badRequest, forbidden, zodFieldErrors } from "@/lib/errors";
import { parseCsv } from "@/lib/csv";
import { patientCodeFromSeq } from "@/lib/format";
import { patientSchema, type PatientInput } from "@/lib/validation/schemas";

/**
 * CSV import of patients copied from the paper register (report §10 "data migration").
 * Every row is validated; nothing is saved unless every row is valid (all-or-nothing),
 * and a per-row error report is returned so staff can fix the file and try again.
 */

export const IMPORT_COLUMNS = [
  "fullName",
  "dob",
  "gender",
  "admissionDate",
  "guardianName",
  "guardianPhone",
  "address",
  "conditionCategory",
  "bloodGroup",
  "allergies",
  "emergencyContactName",
  "emergencyContactPhone",
  "notes",
] as const;

export const IMPORT_TEMPLATE =
  IMPORT_COLUMNS.join(",") +
  "\r\n" +
  'Ayesha Khan,2012-04-15,FEMALE,2020-01-10,Imran Khan,0300-1234567,"House 12, Street 4, Lahore",Down syndrome,B+,Peanuts,Sara Khan,0321-7654321,Likes music therapy\r\n';

const GENDER_ALIASES: Record<string, string> = { m: "MALE", male: "MALE", f: "FEMALE", female: "FEMALE", o: "OTHER", other: "OTHER" };

/** Accept DD/MM/YYYY (common in the register) as well as YYYY-MM-DD. */
function normaliseDate(v: string): string {
  const t = v.trim();
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return t;
}

export interface ImportRowError {
  row: number;
  name: string;
  errors: Record<string, string>;
}

export async function importPatients(actor: Actor, csvText: string, opts: { dryRun: boolean }) {
  if (!can(actor.role, "admin")) throw forbidden();
  if (csvText.length > 2_000_000) throw badRequest("File is too large (max 2 MB)");
  const rows = parseCsv(csvText);
  if (rows.length < 2) throw badRequest("The file has no data rows. Download the template to see the expected format.");
  const header = rows[0].map((h) => h.trim());
  const missing = IMPORT_COLUMNS.slice(0, 8).filter((c) => !header.includes(c));
  if (missing.length) throw badRequest(`Missing required columns: ${missing.join(", ")}`);

  const valid: PatientInput[] = [];
  const errors: ImportRowError[] = [];
  rows.slice(1).forEach((cells, i) => {
    const obj: Record<string, string> = {};
    header.forEach((h, idx) => (obj[h] = (cells[idx] ?? "").trim()));
    if (obj.gender) obj.gender = GENDER_ALIASES[obj.gender.toLowerCase()] ?? obj.gender.toUpperCase();
    if (obj.dob) obj.dob = normaliseDate(obj.dob);
    if (obj.admissionDate) obj.admissionDate = normaliseDate(obj.admissionDate);
    if (obj.bloodGroup) obj.bloodGroup = obj.bloodGroup.toUpperCase().replace(/\s/g, "");
    const result = patientSchema.safeParse(obj);
    if (result.success) valid.push(result.data);
    else errors.push({ row: i + 2, name: obj.fullName || "(no name)", errors: zodFieldErrors(result.error) });
  });

  if (opts.dryRun || errors.length) {
    return { imported: 0, valid: valid.length, errors, preview: valid.slice(0, 10).map((p) => ({ fullName: p.fullName, guardianName: p.guardianName, conditionCategory: p.conditionCategory })) };
  }

  await db.$transaction(
    async (tx) => {
      for (const data of valid) {
        const created = await tx.patient.create({ data: { ...data, patientCode: `TMP-${crypto.randomUUID()}` } });
        await tx.patient.update({ where: { id: created.id }, data: { patientCode: patientCodeFromSeq(created.seq) } });
      }
      await audit(actor, "IMPORT", "Patient", null, { rows: valid.length }, tx);
    },
    { timeout: 60_000 },
  );
  return { imported: valid.length, valid: valid.length, errors: [], preview: [] };
}
