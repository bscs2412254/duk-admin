import { isLocale, type Locale } from "@/lib/i18n";

/**
 * Display preferences: language, text size and contrast. They are kept in cookies on each
 * device (no database change), so a staff member who needs large text gets it on their own
 * computer without changing anyone else's screen.
 */
export const PREF_COOKIES = { locale: "duk_lang", textSize: "duk_text", contrast: "duk_contrast" } as const;

export const TEXT_SIZES = ["normal", "large", "xlarge"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const CONTRASTS = ["normal", "high"] as const;
export type Contrast = (typeof CONTRASTS)[number];

export interface Preferences {
  locale: Locale;
  textSize: TextSize;
  contrast: Contrast;
}

export const DEFAULT_PREFERENCES: Preferences = { locale: "en", textSize: "normal", contrast: "normal" };

export function parsePreferences(get: (name: string) => string | undefined): Preferences {
  const locale = get(PREF_COOKIES.locale);
  const textSize = get(PREF_COOKIES.textSize);
  const contrast = get(PREF_COOKIES.contrast);
  return {
    locale: isLocale(locale) ? locale : DEFAULT_PREFERENCES.locale,
    textSize: (TEXT_SIZES as readonly string[]).includes(textSize ?? "") ? (textSize as TextSize) : DEFAULT_PREFERENCES.textSize,
    contrast: (CONTRASTS as readonly string[]).includes(contrast ?? "") ? (contrast as Contrast) : DEFAULT_PREFERENCES.contrast,
  };
}

export const PREF_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
