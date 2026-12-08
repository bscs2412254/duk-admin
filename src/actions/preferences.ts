"use server";

import { cookies } from "next/headers";
import { isLocale } from "@/lib/i18n";
import { CONTRASTS, PREF_COOKIES, PREF_COOKIE_MAX_AGE, TEXT_SIZES } from "@/lib/preferences";

/**
 * Save display preferences (language, text size, contrast) in cookies on this device.
 * Unknown values are ignored, so the cookies can only ever hold the allowed options.
 */
export async function setPreferencesAction(input: { locale?: string; textSize?: string; contrast?: string }): Promise<void> {
  const store = await cookies();
  const opts = { path: "/", maxAge: PREF_COOKIE_MAX_AGE, sameSite: "lax" as const, httpOnly: false };
  if (isLocale(input.locale)) store.set(PREF_COOKIES.locale, input.locale, opts);
  if ((TEXT_SIZES as readonly string[]).includes(input.textSize ?? "")) store.set(PREF_COOKIES.textSize, input.textSize!, opts);
  if ((CONTRASTS as readonly string[]).includes(input.contrast ?? "")) store.set(PREF_COOKIES.contrast, input.contrast!, opts);
}
