/**
 * Date helpers. Date-only fields (dob, admission, bill date...) are stored as UTC midnight
 * and always formatted in UTC. Date-times (appointments, audit) are shown in the Centre's
 * timezone (NEXT_PUBLIC_APP_TIMEZONE, default Asia/Karachi) so the server's own timezone never matters.
 */
import { ltr } from "@/lib/format";

export const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Karachi";

const DAY_MS = 86_400_000;

/** "YYYY-MM-DD" -> Date at UTC midnight. */
export function parseDateOnly(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) throw new Error(`Invalid date: ${value}`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCMonth() !== Number(m[2]) - 1) throw new Error(`Invalid date: ${value}`);
  return d;
}

/** Date -> "YYYY-MM-DD" using UTC parts (for date-only values). */
export function toDateInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
}

/** Offset (ms) of `tz` from UTC at the given instant. */
export function tzOffsetMs(instant: Date, tz: string = APP_TIMEZONE): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Parse a date-time. Accepts full ISO strings with offset/Z, or a local "YYYY-MM-DDTHH:mm"
 * (as produced by <input type="datetime-local">) interpreted in the Centre's timezone.
 */
export function parseDateTime(value: string, tz: string = APP_TIMEZONE): Date {
  const v = value.trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(v)) {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) throw new Error(`Invalid date-time: ${value}`);
    return d;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v);
  if (!m) throw new Error(`Invalid date-time: ${value}`);
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0);
  let result = guess - tzOffsetMs(new Date(guess), tz);
  // Re-check once in case the offset differs at the corrected instant (DST edges).
  result = guess - tzOffsetMs(new Date(result), tz);
  return new Date(result);
}

/** Date -> "YYYY-MM-DDTHH:mm" in the Centre's timezone (for datetime-local inputs). */
export function toDateTimeInput(d: Date | string | null | undefined, tz: string = APP_TIMEZONE): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const local = new Date(date.getTime() + tzOffsetMs(date, tz));
  return local.toISOString().slice(0, 16);
}

/** Start of the given day (in the Centre's timezone) as a UTC instant. */
export function startOfDay(d: Date = new Date(), tz: string = APP_TIMEZONE): Date {
  const local = new Date(d.getTime() + tzOffsetMs(d, tz));
  const midnightLocalAsUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(midnightLocalAsUtc - tzOffsetMs(new Date(midnightLocalAsUtc), tz));
}

/** Start of the month containing `d` (Centre timezone) as a UTC instant. */
export function startOfMonth(d: Date = new Date(), tz: string = APP_TIMEZONE): Date {
  const local = new Date(d.getTime() + tzOffsetMs(d, tz));
  const firstLocalAsUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1);
  return new Date(firstLocalAsUtc - tzOffsetMs(new Date(firstLocalAsUtc), tz));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

/** Today's date (Centre timezone) as a UTC-midnight date-only value. */
export function todayDateOnly(now: Date = new Date(), tz: string = APP_TIMEZONE): Date {
  return parseDateOnly(toDateTimeInput(now, tz).slice(0, 10));
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return ltr(new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date));
}

export function formatDateTime(d: Date | string | null | undefined, tz: string = APP_TIMEZONE): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return ltr(
    new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  }).format(date),
  );
}

export function formatTime(d: Date | string, tz: string = APP_TIMEZONE): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return ltr(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: tz }).format(date));
}

/** Age in whole years at `at` (both date-only values). */
export function ageInYears(dob: Date, at: Date = new Date()): number {
  let age = at.getUTCFullYear() - dob.getUTCFullYear();
  const m = at.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

/** Age in (fractional) months, using the WHO convention of 30.4375 days per month. */
export function ageInMonths(dob: Date, at: Date): number {
  return (at.getTime() - dob.getTime()) / DAY_MS / 30.4375;
}

/** "YYYY-MM" key for a date-only value. */
export function monthKey(d: Date): string {
  return d.toISOString().slice(0, 7);
}

/** "YYYY-MM" key of an instant in the Centre's timezone. */
export function monthKeyTz(d: Date, tz: string = APP_TIMEZONE): string {
  return toDateTimeInput(d, tz).slice(0, 7);
}

export function formatMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return ltr(new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1))));
}

/** The last `n` month keys ending with the current month (oldest first). */
export function lastMonthKeys(n: number, now: Date = new Date()): string[] {
  const current = monthKeyTz(now);
  const [y, m] = current.split("-").map(Number);
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  return keys;
}
