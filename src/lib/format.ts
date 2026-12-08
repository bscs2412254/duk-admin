/**
 * Wrap left-to-right text (dates, amounts, codes) in invisible Unicode isolation marks, so it
 * keeps its order inside right-to-left Urdu sentences ("09 Dec 2026, 11:00 am" instead of
 * "11:00 am 09"). The marks are invisible and change nothing in English.
 */
const LRI = "\u2066"; // left-to-right isolate
const PDI = "\u2069"; // pop directional isolate

export function ltr(text: string): string {
  return `${LRI}${text}${PDI}`;
}

/** Remove the isolation marks again, for CSV files and other plain-text output. */
export function stripBidi(text: string): string {
  return text.replace(/[\u2066-\u2069]/g, "");
}

export function formatCurrency(amount: number | string | { toString(): string }): string {
  const n = typeof amount === "number" ? amount : Number(amount.toString());
  // A non-breaking space keeps "Rs" and the number on the same line.
  return ltr(`Rs\u00a0${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(n)}`);
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function patientCodeFromSeq(seq: number): string {
  return `DK-${String(seq).padStart(4, "0")}`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
