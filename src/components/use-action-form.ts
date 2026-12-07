"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";

/** Convert a form into a plain object. Keys that appear more than once (checkbox groups) become arrays. */
export function formToObject(form: HTMLFormElement, arrayKeys: string[] = []): Record<string, unknown> {
  const fd = new FormData(form);
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    const values = fd.getAll(key).filter((v): v is string => typeof v === "string");
    out[key] = arrayKeys.includes(key) || values.length > 1 ? values : values[0];
  }
  for (const key of arrayKeys) if (!(key in out)) out[key] = [];
  return out;
}

interface Options<T> {
  arrayKeys?: string[];
  successMessage?: string;
  onSuccess?: (data: T | undefined) => void;
  /** Refresh server components after success (default true). */
  refresh?: boolean;
}

/**
 * Submit a form to a server action, show field errors returned by server-side validation,
 * a loading state while pending, and a toast on success or failure.
 */
export function useActionForm<T>(action: (input: Record<string, unknown>) => Promise<ActionResult<T>>, opts: Options<T> = {}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = formToObject(e.currentTarget, opts.arrayKeys);
    setFormError(null);
    startTransition(async () => {
      try {
        const res = await action(input);
        if (res.ok) {
          setErrors({});
          toast.success(res.message ?? opts.successMessage ?? "Saved");
          if (opts.refresh !== false) router.refresh();
          opts.onSuccess?.(res.data);
        } else {
          setErrors(res.fieldErrors ?? {});
          setFormError(res.error);
          if (!res.fieldErrors) toast.error(res.error);
        }
      } catch {
        setFormError("Could not reach the server. Check the connection and try again.");
      }
    });
  }

  return { onSubmit, pending, errors, formError, setErrors };
}
