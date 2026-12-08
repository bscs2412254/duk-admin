import { describe, expect, it } from "vitest";
import { enumLabel, isLocale, isRtl, makeT, translate } from "@/lib/i18n";
import { ur } from "@/lib/i18n/ur";
import { parsePreferences } from "@/lib/preferences";
import { describeLead } from "@/lib/reminders";
import { BILL_CATEGORIES, CONDITION_CATEGORIES, GENDERS, PAID_BY, REMINDER_LEAD_OPTIONS, ROLE_LABELS } from "@/lib/constants";

describe("translate", () => {
  it("returns English unchanged when the language is English", () => {
    expect(translate("en", "Add patient")).toBe("Add patient");
  });

  it("returns the Urdu text when the language is Urdu", () => {
    expect(translate("ur", "Add patient")).toBe("مریض شامل کریں");
  });

  it("falls back to the original text when there is no translation (e.g. names typed by staff)", () => {
    expect(translate("ur", "Ahmed Raza")).toBe("Ahmed Raza");
  });

  it("fills placeholders in both languages", () => {
    expect(translate("en", "Page {page} of {pages}", { page: 2, pages: 5 })).toBe("Page 2 of 5");
    expect(translate("ur", "Page {page} of {pages}", { page: 2, pages: 5 })).toBe("صفحہ 2 از 5");
  });

  it("translates server validation messages that contain a field name", () => {
    expect(translate("ur", "Full name is required")).toBe("پورا نام درکار ہے");
    expect(translate("ur", "Notes must be at most 2000 characters")).toBe("نوٹس زیادہ سے زیادہ 2000 حروف کا ہو سکتا ہے");
    expect(translate("ur", "Patient not found")).toBe("مریض نہیں ملا");
  });

  it("translates every reminder lead time, including computed ones", () => {
    for (const o of REMINDER_LEAD_OPTIONS) expect(translate("ur", describeLead(o.value))).not.toBe(describeLead(o.value));
    expect(translate("ur", "3 days before")).toBe("3 دن پہلے");
  });

  it("makeT binds the language", () => {
    expect(makeT("ur")("Save")).toBe("محفوظ کریں");
    expect(makeT("en")("Save")).toBe("Save");
  });
});

describe("Urdu dictionary", () => {
  it("covers every option list shown in forms and filters", () => {
    const t = makeT("ur");
    for (const v of [...GENDERS, ...PAID_BY, ...BILL_CATEGORIES]) expect(enumLabel(t, v)).not.toBe(enumLabel(makeT("en"), v));
    for (const c of CONDITION_CATEGORIES) expect(t(c)).not.toBe(c);
    for (const r of Object.values(ROLE_LABELS)) expect(t(r)).not.toBe(r);
  });

  it("keeps every {placeholder} of the English text in the Urdu text", () => {
    for (const [en, urText] of Object.entries(ur)) {
      if (en.startsWith("~")) continue;
      const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
      expect(names(urText), en).toBe(names(en));
    }
  });

  it("has valid patterns", () => {
    for (const key of Object.keys(ur).filter((k) => k.startsWith("~"))) expect(() => new RegExp(key.slice(1))).not.toThrow();
  });
});

describe("preferences", () => {
  it("uses safe defaults and ignores unknown cookie values", () => {
    expect(parsePreferences(() => undefined)).toEqual({ locale: "en", textSize: "normal", contrast: "normal" });
    const bad = { duk_lang: "fr", duk_text: "huge", duk_contrast: "<script>" } as Record<string, string>;
    expect(parsePreferences((n) => bad[n])).toEqual({ locale: "en", textSize: "normal", contrast: "normal" });
  });

  it("reads valid values", () => {
    const good = { duk_lang: "ur", duk_text: "xlarge", duk_contrast: "high" } as Record<string, string>;
    expect(parsePreferences((n) => good[n])).toEqual({ locale: "ur", textSize: "xlarge", contrast: "high" });
  });

  it("knows which languages are right-to-left", () => {
    expect(isRtl("ur")).toBe(true);
    expect(isRtl("en")).toBe(false);
    expect(isLocale("ur")).toBe(true);
    expect(isLocale("de")).toBe(false);
  });
});
