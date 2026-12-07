import who from "@/lib/who/bmi-for-age.json";
import { ageInMonths } from "@/lib/dates";

/**
 * BMI calculation and classification.
 *  - Adults (18+): standard WHO adult categories.
 *  - Under 18: WHO BMI-for-age z-score / percentile using the official LMS tables
 *    (WHO Child Growth Standards 0-5y and WHO Growth Reference 5-19y).
 * Results are screening indicators for the doctor to interpret, never a diagnosis.
 */

export const BMI_DISCLAIMER = "Screening indicator for the doctor to interpret, not a diagnosis.";

export type Sex = "MALE" | "FEMALE" | "OTHER";
export type BmiMethod = "ADULT" | "WHO_BMI_FOR_AGE";

export interface BmiAssessment {
  bmi: number;
  method: BmiMethod;
  category: string;
  zScore: number | null;
  percentile: number | null;
  tone: "good" | "warn" | "bad" | "neutral";
}

type LmsRow = [number, number, number, number];
const TABLES: Record<"MALE" | "FEMALE", LmsRow[]> = {
  MALE: who.boys as LmsRow[],
  FEMALE: who.girls as LmsRow[],
};
const MAX_MONTHS = 228;

export function computeBmi(heightCm: number, weightKg: number): number {
  if (!(heightCm > 0) || !(weightKg > 0)) throw new Error("Height and weight must be positive numbers");
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export function adultCategory(bmi: number): { category: string; tone: BmiAssessment["tone"] } {
  if (bmi < 18.5) return { category: "Underweight", tone: "warn" };
  if (bmi < 25) return { category: "Normal weight", tone: "good" };
  if (bmi < 30) return { category: "Overweight", tone: "warn" };
  return { category: "Obese", tone: "bad" };
}

/** LMS parameters for a (fractional) age in months, linearly interpolated between table rows. */
export function lmsFor(sex: "MALE" | "FEMALE", months: number): { L: number; M: number; S: number } | null {
  if (months < 0 || months > MAX_MONTHS) return null;
  const table = TABLES[sex];
  const lo = Math.floor(months);
  const hi = Math.min(lo + 1, MAX_MONTHS);
  const a = table[lo];
  const b = table[hi];
  const t = months - lo;
  return {
    L: a[1] + (b[1] - a[1]) * t,
    M: a[2] + (b[2] - a[2]) * t,
    S: a[3] + (b[3] - a[3]) * t,
  };
}

/** WHO LMS z-score, including WHO's restricted adjustment beyond +/-3 SD. */
export function lmsZScore(value: number, L: number, M: number, S: number): number {
  const sd = (k: number) => M * Math.pow(1 + L * S * k, 1 / L);
  let z = (Math.pow(value / M, L) - 1) / (L * S);
  if (z > 3) {
    const sd3 = sd(3);
    const sd23 = sd3 - sd(2);
    z = 3 + (value - sd3) / sd23;
  } else if (z < -3) {
    const sd3neg = sd(-3);
    const sd23neg = sd(-2) - sd3neg;
    z = -3 + (value - sd3neg) / sd23neg;
  }
  return z;
}

/** Standard normal CDF (Abramowitz-Stegun 7.1.26 erf approximation, error < 1.5e-7). */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

function childCategory(z: number, months: number): { category: string; tone: BmiAssessment["tone"] } {
  if (months < 60) {
    // WHO Child Growth Standards (0-5 years) cut-offs
    if (z > 3) return { category: "Obese", tone: "bad" };
    if (z > 2) return { category: "Overweight", tone: "warn" };
    if (z > 1) return { category: "Possible risk of overweight", tone: "warn" };
    if (z < -3) return { category: "Severely wasted", tone: "bad" };
    if (z < -2) return { category: "Wasted", tone: "warn" };
    return { category: "Normal", tone: "good" };
  }
  // WHO Growth Reference (5-19 years) cut-offs
  if (z > 2) return { category: "Obesity", tone: "bad" };
  if (z > 1) return { category: "Overweight", tone: "warn" };
  if (z < -3) return { category: "Severe thinness", tone: "bad" };
  if (z < -2) return { category: "Thinness", tone: "warn" };
  return { category: "Normal", tone: "good" };
}

export function assessBmi(input: {
  heightCm: number;
  weightKg: number;
  dob: Date;
  sex: Sex;
  measuredOn: Date;
}): BmiAssessment {
  const bmi = computeBmi(input.heightCm, input.weightKg);
  const months = ageInMonths(input.dob, input.measuredOn);

  if (months >= 18 * 12) {
    const { category, tone } = adultCategory(bmi);
    return { bmi, method: "ADULT", category, zScore: null, percentile: null, tone };
  }

  if (input.sex === "OTHER") {
    return {
      bmi,
      method: "WHO_BMI_FOR_AGE",
      category: "Not classified (sex-specific WHO chart required)",
      zScore: null,
      percentile: null,
      tone: "neutral",
    };
  }

  const lms = lmsFor(input.sex, Math.max(0, months));
  if (!lms) {
    return { bmi, method: "WHO_BMI_FOR_AGE", category: "Not classified", zScore: null, percentile: null, tone: "neutral" };
  }
  const exactZ = lmsZScore(bmi, lms.L, lms.M, lms.S);
  const zScore = Math.round(exactZ * 100) / 100;
  const percentile = Math.round(normalCdf(exactZ) * 1000) / 10;
  const { category, tone } = childCategory(exactZ, months);
  return { bmi, method: "WHO_BMI_FOR_AGE", category, zScore, percentile, tone };
}

export function bmiTone(category: string): BmiAssessment["tone"] {
  const c = category.toLowerCase();
  if (c.startsWith("normal")) return "good";
  if (c.includes("obes") || c.includes("severe")) return "bad";
  if (c.includes("not classified")) return "neutral";
  return "warn";
}
