import { ur } from "@/lib/i18n/ur";
import { titleCase } from "@/lib/format";

/**
 * Tiny translation layer (no paid service, no extra library).
 *
 * The English text itself is the key: t("Add patient") returns the Urdu entry from ur.ts when
 * the interface is in Urdu, and the English text otherwise. Anything without an Urdu entry
 * (for example names and notes typed by staff) is shown unchanged, so nothing can go blank.
 *
 * Placeholders: t("Page {page} of {pages}", { page: 1, pages: 4 }).
 */
export const LOCALES = ["en", "ur"] as const;
export type Locale = (typeof LOCALES)[number];
export type Vars = Record<string, string | number>;
export type TFunction = (key: string, vars?: Vars) => string;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function isRtl(locale: Locale): boolean {
  return locale === "ur";
}

function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/**
 * Messages built on the server with a value inside them ("Patient DK-0004 not found").
 * Each pattern captures the variable parts, which are passed into the Urdu template in order.
 */
const PATTERNS: { re: RegExp; key: string }[] = Object.keys(ur)
  .filter((k) => k.startsWith("~"))
  .map((k) => ({ re: new RegExp(`^${k.slice(1)}$`), key: k }));

export function translate(locale: Locale, key: string, vars?: Vars): string {
  if (locale === "en" || !key) return fill(key, vars);
  const hit = ur[key];
  if (hit !== undefined) return fill(hit, vars);
  for (const p of PATTERNS) {
    const m = p.re.exec(key);
    // Captured parts are translated too, so "Full name is required" becomes "پورا نام درکار ہے".
    if (m) return ur[p.key].replace(/\$(\d)/g, (_, i: string) => translate(locale, m[Number(i)] ?? ""));
  }
  return fill(key, vars);
}

export function makeT(locale: Locale): TFunction {
  return (key, vars) => translate(locale, key, vars);
}

/** Translate an enum value such as "DOCTOR_FEE" via its English label ("Doctor Fee"). */
export function enumLabel(t: TFunction, value: string | null | undefined): string {
  if (!value) return "";
  return t(titleCase(value));
}
