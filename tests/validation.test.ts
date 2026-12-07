import { describe, expect, it } from "vitest";
import { appointmentSchema, billSchema, bmiSchema, changePasswordSchema, medicineSchema, patientSchema } from "@/lib/validation/schemas";
import { parseCsv, toCsv } from "@/lib/csv";
import { parseDateTime, toDateTimeInput } from "@/lib/dates";
import { can } from "@/lib/permissions";

const validPatient = {
  fullName: "Ayesha Khan",
  dob: "2012-04-15",
  gender: "FEMALE",
  admissionDate: "2020-01-10",
  guardianName: "Imran Khan",
  guardianPhone: "0300-1234567",
  address: "House 12, Lahore",
  conditionCategory: "Down syndrome",
  bloodGroup: "",
  allergies: "",
};

describe("patient validation (report §6.1)", () => {
  it("accepts a valid patient and normalises the phone number", () => {
    const p = patientSchema.parse(validPatient);
    expect(p.guardianPhone).toBe("03001234567");
    expect(p.bloodGroup).toBeNull();
    expect(p.allergies).toBeNull();
    expect(p.dob.toISOString()).toBe("2012-04-15T00:00:00.000Z");
  });
  it("rejects a wrongly formatted phone number", () => {
    const r = patientSchema.safeParse({ ...validPatient, guardianPhone: "12345" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["guardianPhone"]);
  });
  it("rejects missing required fields and future birth dates", () => {
    expect(patientSchema.safeParse({ ...validPatient, fullName: "  " }).success).toBe(false);
    expect(patientSchema.safeParse({ ...validPatient, dob: "2999-01-01" }).success).toBe(false);
    expect(patientSchema.safeParse({ ...validPatient, dob: "2020-02-31" }).success).toBe(false);
  });
});

describe("other schemas", () => {
  it("medicine end date cannot be before start date", () => {
    const r = medicineSchema.safeParse({ name: "X", dose: "1", frequency: "Daily", startDate: "2026-05-10", endDate: "2026-05-01", prescribedBy: "Dr" });
    expect(r.success).toBe(false);
  });
  it("bill amount must be positive", () => {
    expect(billSchema.safeParse({ billDate: "2026-01-01", description: "Fee", category: "DOCTOR_FEE", amount: "0", paidBy: "CENTRE", status: "PAID" }).success).toBe(false);
    expect(billSchema.parse({ billDate: "2026-01-01", description: "Fee", category: "DOCTOR_FEE", amount: "1500.555", paidBy: "CENTRE", status: "PAID" }).amount).toBe(1500.56);
  });
  it("BMI height/weight ranges are enforced", () => {
    expect(bmiSchema.safeParse({ measuredOn: "2026-01-01", heightCm: "500", weightKg: "40" }).success).toBe(false);
    expect(bmiSchema.safeParse({ measuredOn: "2026-01-01", heightCm: "150", weightKg: "40" }).success).toBe(true);
  });
  it("appointment reminder lead times become a sorted unique list", () => {
    const a = appointmentSchema.parse({ patientId: "p", doctorId: "d", appointmentAt: "2030-01-01T10:00", location: "X", reason: "Y", remindBeforeMinutes: ["120", "1440", "120"] });
    expect(a.remindBeforeMinutes).toEqual([1440, 120]);
  });
  it("password change rules", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "Admin@123", newPassword: "short1", confirmPassword: "short1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "Admin@123", newPassword: "longpassword", confirmPassword: "longpassword" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "Admin@123", newPassword: "NewPass2026", confirmPassword: "Different1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "Admin@123", newPassword: "NewPass2026", confirmPassword: "NewPass2026" }).success).toBe(true);
  });
});

describe("timezone handling (Centre time = Asia/Karachi, UTC+5)", () => {
  it("interprets datetime-local values in Centre time", () => {
    expect(parseDateTime("2026-12-10T10:00", "Asia/Karachi").toISOString()).toBe("2026-12-10T05:00:00.000Z");
    expect(toDateTimeInput(new Date("2026-12-10T05:00:00Z"), "Asia/Karachi")).toBe("2026-12-10T10:00");
  });
  it("accepts explicit ISO offsets", () => {
    expect(parseDateTime("2026-12-10T10:00:00Z").toISOString()).toBe("2026-12-10T10:00:00.000Z");
  });
});

describe("roles (report §5)", () => {
  it("Admin full, Staff add/edit, Viewer read-only", () => {
    expect([can("ADMIN", "delete"), can("ADMIN", "admin")]).toEqual([true, true]);
    expect([can("STAFF", "write"), can("STAFF", "delete"), can("STAFF", "admin")]).toEqual([true, false, false]);
    expect([can("VIEWER", "read"), can("VIEWER", "write")]).toEqual([true, false]);
    expect(can(undefined, "read")).toBe(false);
  });
});

describe("CSV", () => {
  it("round-trips quotes, commas and newlines", () => {
    const csv = toCsv(["a", "b"], [["x, y", 'say "hi"'], ["line\nbreak", 5]]);
    const rows = parseCsv(csv);
    expect(rows).toEqual([["a", "b"], ["x, y", 'say "hi"'], ["line\nbreak", "5"]]);
  });
  it("neutralises spreadsheet formulas", () => {
    expect(toCsv(["a"], [["=HYPERLINK(1)"]])).toContain("'=HYPERLINK(1)");
  });
});
