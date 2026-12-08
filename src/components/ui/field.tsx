"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/format";
import { useT } from "@/components/i18n-provider";

/* Labels, hints, placeholders and errors are passed in English and translated here. */

const control =
  "block w-full rounded-lg border bg-white px-3 py-2 text-[0.95rem] text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:bg-slate-100";

function controlClass(error?: string, className?: string) {
  return cn(control, error ? "border-red-400" : "border-slate-300", className);
}

interface FieldProps {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({ label, name, error, hint, required, className, children }: FieldProps) {
  const t = useT();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={name} className="block text-sm font-medium text-slate-700">
        {t(label)}
        {required && <span className="ms-0.5 text-red-600" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-sm text-red-600" role="alert">
          {t(error)}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{typeof hint === "string" ? t(hint) : hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = ComponentProps<"input"> & { error?: string };
export function Input({ error, className, placeholder, ...rest }: InputProps) {
  const t = useT();
  return (
    <input
      placeholder={placeholder ? t(placeholder) : undefined}
      id={rest.id ?? rest.name}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${rest.name}-error` : undefined}
      className={controlClass(error, className)}
      {...rest}
    />
  );
}

type SelectProps = ComponentProps<"select"> & { error?: string };
export function Select({ error, className, children, ...rest }: SelectProps) {
  return (
    <select
      id={rest.id ?? rest.name}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${rest.name}-error` : undefined}
      className={controlClass(error, className)}
      {...rest}
    >
      {children}
    </select>
  );
}

type TextareaProps = ComponentProps<"textarea"> & { error?: string };
export function Textarea({ error, className, rows = 3, placeholder, ...rest }: TextareaProps) {
  const t = useT();
  return (
    <textarea
      placeholder={placeholder ? t(placeholder) : undefined}
      id={rest.id ?? rest.name}
      rows={rows}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${rest.name}-error` : undefined}
      className={controlClass(error, className)}
      {...rest}
    />
  );
}

export function FormError({ message }: { message?: string | null }) {
  const t = useT();
  if (!message) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {t(message)}
    </div>
  );
}
