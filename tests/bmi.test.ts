import { describe, expect, it } from "vitest";
import { adultCategory, assessBmi, computeBmi, lmsFor, lmsZScore, normalCdf } from "@/lib/bmi";
import { parseDateOnly } from "@/lib/dates";

describe("computeBmi", () => {
  it("uses weight / height(m)^2 rounded to 1 decimal", () => {
    expect(computeBmi(170, 65)).toBe(22.5);
    expect(computeBmi(150, 45)).toBe(20);
    expect(computeBmi(120, 22)).toBe(15.3);
  });
  it("rejects non-positive values", () => {
    expect(() => computeBmi(0, 50)).toThrow();
    expect(() => computeBmi(150, -1)).toThrow();
  });
});

describe("adult categories (report §6.7)", () => {
  it.each([
    [18.4, "Underweight"],
    [18.5, "Normal weight"],
    [24.9, "Normal weight"],
    [25, "Overweight"],
    [29.9, "Overweight"],
    [30, "Obese"],
  ])("BMI %s -> %s", (bmi, cat) => {
    expect(adultCategory(bmi).category).toBe(cat);
  });
});

describe("WHO LMS z-scores", () => {
  // WHO Growth Reference 2007, boys, 61 months: L=-0.7387, M=15.2641, S=0.08390
  // Published SD lines: SD-2 = 13.031, SD2 = 18.259, SD3 = 20.166, SD4 = 22.072
  const lms = lmsFor("MALE", 61)!;

  it("loads the official LMS parameters", () => {
    expect(lms.L).toBeCloseTo(-0.7387, 4);
    expect(lms.M).toBeCloseTo(15.2641, 4);
    expect(lms.S).toBeCloseTo(0.0839, 4);
  });
  it("median -> z = 0, 50th percentile", () => {
    expect(lmsZScore(lms.M, lms.L, lms.M, lms.S)).toBeCloseTo(0, 6);
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
  });
  it("matches WHO published SD lines", () => {
    expect(lmsZScore(18.259, lms.L, lms.M, lms.S)).toBeCloseTo(2, 2);
    expect(lmsZScore(13.031, lms.L, lms.M, lms.S)).toBeCloseTo(-2, 2);
    expect(lmsZScore(20.166, lms.L, lms.M, lms.S)).toBeCloseTo(3, 2);
  });
  it("applies WHO restricted adjustment beyond +3 SD", () => {
    expect(lmsZScore(22.072, lms.L, lms.M, lms.S)).toBeCloseTo(4, 1);
  });
  it("covers 0-228 months for both sexes and rejects other ages", () => {
    expect(lmsFor("FEMALE", 0)).not.toBeNull();
    expect(lmsFor("FEMALE", 228)).not.toBeNull();
    expect(lmsFor("MALE", 229)).toBeNull();
    expect(lmsFor("MALE", -1)).toBeNull();
  });
  it("normal CDF is accurate", () => {
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1)).toBeCloseTo(0.1587, 3);
  });
});

describe("assessBmi picks the right method by age (report §6.7)", () => {
  const measuredOn = parseDateOnly("2026-06-01");

  it("adults (18+) use adult categories", () => {
    const r = assessBmi({ heightCm: 165, weightKg: 82, dob: parseDateOnly("1990-03-10"), sex: "FEMALE", measuredOn });
    expect(r.method).toBe("ADULT");
    expect(r.category).toBe("Obese");
    expect(r.percentile).toBeNull();
  });

  it("children use WHO BMI-for-age, not adult cut-offs", () => {
    // A 10-year-old boy with BMI ~17.6: 'normal' in adults would be 'Underweight', but for age it is around the 75th percentile
    const r = assessBmi({ heightCm: 138, weightKg: 33.5, dob: parseDateOnly("2016-06-01"), sex: "MALE", measuredOn });
    expect(r.method).toBe("WHO_BMI_FOR_AGE");
    expect(r.bmi).toBe(17.6);
    expect(r.category).toBe("Normal");
    expect(r.percentile).toBeGreaterThan(50);
    expect(r.percentile).toBeLessThan(90);
  });

  it("flags obesity in children above +2 SD", () => {
    const r = assessBmi({ heightCm: 110, weightKg: 26, dob: parseDateOnly("2021-05-01"), sex: "FEMALE", measuredOn });
    expect(r.method).toBe("WHO_BMI_FOR_AGE");
    expect(r.zScore!).toBeGreaterThan(2);
    expect(r.category).toBe("Obesity");
  });

  it("does not classify children with unspecified sex", () => {
    const r = assessBmi({ heightCm: 120, weightKg: 22, dob: parseDateOnly("2018-01-01"), sex: "OTHER", measuredOn });
    expect(r.category).toMatch(/Not classified/);
  });
});
