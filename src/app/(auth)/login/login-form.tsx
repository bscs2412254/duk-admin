"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, HeartPulse, LogIn } from "lucide-react";
import { loginAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { useT } from "@/components/i18n-provider";

export function LoginForm({ next, notice }: { next: string; notice: string | null }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);
  const router = useRouter();
  const t = useT();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = await loginAction({ username: fd.get("username"), password: fd.get("password"), next });
      if (res.ok && res.data) {
        router.replace(res.data.redirectTo);
        router.refresh();
      } else if (!res.ok) {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8 flex items-center gap-3 lg:hidden">
        <div className="rounded-xl bg-brand-600 p-2 text-white">
          <HeartPulse className="size-6" />
        </div>
        <p className="text-lg font-bold text-slate-900">{t("Dar-ul-Khushnud Admin")}</p>
      </div>
      <h2 className="text-2xl font-bold text-slate-900">{t("Welcome back")}</h2>
      <p className="mt-1 text-slate-500">{t("Log in with your staff account.")}</p>
      {notice && <p className="mt-5 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-800">{t(notice)}</p>}
      <form onSubmit={onSubmit} className="mt-6 space-y-5" noValidate>
        <FormError message={error} />
        <Field label="Username or email" name="username" error={fieldErrors.username}>
          <Input name="username" autoComplete="username" autoFocus required error={fieldErrors.username} placeholder="admin" />
        </Field>
        <Field label="Password" name="password" error={fieldErrors.password}>
          <div className="relative">
            <Input name="password" type={show ? "text" : "password"} autoComplete="current-password" required error={fieldErrors.password} className="pe-10" />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 end-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              aria-label={t(show ? "Hide password" : "Show password")}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={pending} icon={<LogIn className="size-4" />}>
          {t("Log in")}
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-slate-400">{t("The account locks for 15 minutes after 5 failed attempts.")}</p>
    </div>
  );
}
