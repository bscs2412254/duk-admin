"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Contrast, Languages, Type } from "lucide-react";
import { setPreferencesAction } from "@/actions/preferences";
import { useLocale, useT } from "@/components/i18n-provider";
import type { Locale } from "@/lib/i18n";
import type { Contrast as ContrastPref, TextSize } from "@/lib/preferences";
import { cn } from "@/lib/format";

function usePreferenceSaver() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function save(input: { locale?: Locale; textSize?: TextSize; contrast?: ContrastPref }) {
    // Apply visual settings at once; the refresh then re-renders every page in the new language.
    const html = document.documentElement;
    if (input.textSize) html.dataset.textSize = input.textSize;
    if (input.contrast) html.dataset.contrast = input.contrast;
    start(async () => {
      await setPreferencesAction(input);
      router.refresh();
    });
  }
  return { save, pending };
}

/** English / اردو switch for the top bar and the login page. */
export function LanguageSwitch({ className, dark }: { className?: string; dark?: boolean }) {
  const locale = useLocale();
  const t = useT();
  const { save, pending } = usePreferenceSaver();
  const options: { value: Locale; label: string; lang: string }[] = [
    { value: "en", label: "English", lang: "en" },
    { value: "ur", label: "اردو", lang: "ur" },
  ];
  return (
    <div
      role="group"
      aria-label={t("Language")}
      className={cn("flex items-center gap-1 rounded-lg p-1", dark ? "bg-white/10" : "bg-slate-100", pending && "opacity-60", className)}
    >
      <Languages className={cn("mx-1 size-4 shrink-0", dark ? "text-slate-300" : "text-slate-500")} aria-hidden />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.lang}
          disabled={pending}
          aria-pressed={locale === o.value}
          onClick={() => locale !== o.value && save({ locale: o.value })}
          className={cn(
            "rounded-md px-2.5 py-1 text-sm font-medium transition-colors",
            locale === o.value
              ? dark
                ? "bg-white text-ink-950"
                : "bg-white text-slate-900 shadow-sm"
              : dark
                ? "text-slate-300 hover:text-white"
                : "text-slate-600 hover:text-slate-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function OptionGroup<T extends string>({ label, value, options, onChange, disabled }: {
  label: string;
  value: T;
  options: { value: T; label: string; preview?: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-700">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-lg border-2 px-3 py-3 text-sm font-medium transition-colors",
              value === o.value ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
            )}
          >
            {o.preview && <span aria-hidden className={o.preview}>Aa</span>}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Accessibility card on the "My account" page: text size, contrast and language. */
export function AccessibilitySettings({ textSize, contrast }: { textSize: TextSize; contrast: ContrastPref }) {
  const t = useT();
  const { save, pending } = usePreferenceSaver();
  return (
    <div className="space-y-6">
      <OptionGroup<TextSize>
        label={t("Text size")}
        value={textSize}
        disabled={pending}
        onChange={(v) => save({ textSize: v })}
        options={[
          { value: "normal", label: t("Normal"), preview: "text-base" },
          { value: "large", label: t("Large"), preview: "text-lg" },
          { value: "xlarge", label: t("Extra large"), preview: "text-xl" },
        ]}
      />
      <OptionGroup<ContrastPref>
        label={t("Contrast")}
        value={contrast}
        disabled={pending}
        onChange={(v) => save({ contrast: v })}
        options={[
          { value: "normal", label: t("Standard") },
          { value: "high", label: t("High contrast") },
        ]}
      />
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">{t("Language")}</p>
        <LanguageSwitch className="w-fit" />
      </div>
      <p className="flex items-start gap-2 text-xs text-slate-500">
        <Type className="mt-0.5 size-4 shrink-0" aria-hidden />
        <Contrast className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("These settings are saved on this device only, so each staff member can choose what is easiest for them.")}
      </p>
    </div>
  );
}
