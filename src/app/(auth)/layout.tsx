import { HeartPulse, ShieldCheck } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { LanguageSwitch } from "@/components/preferences-controls";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-ink-950 p-12 text-white lg:flex">
        <div className="absolute -top-24 -end-24 size-96 rounded-full bg-brand-600/30 blur-3xl" aria-hidden />
        <div className="absolute -bottom-32 -start-16 size-96 rounded-full bg-brand-400/20 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-3">
          <div className="rounded-xl bg-brand-500 p-2.5">
            <HeartPulse className="size-7" />
          </div>
          <div>
            <p className="text-lg font-bold">{t("Dar-ul-Khushnud")}</p>
            <p className="text-sm text-slate-400">{t("Admin Panel")}</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-bold">{t("Every patient's record, one click away.")}</h1>
          <p className="mt-4 text-lg text-slate-300">
            {t("Medical history, medicines, bills, BMI and doctor appointments, sorted, searchable and backed up, with reminders so no visit is missed.")}
          </p>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-slate-400">
          <ShieldCheck className="size-4" />
          {t("Confidential patient information. Authorised staff only.")}
        </p>
      </div>
      <div className="relative flex flex-1 items-center justify-center bg-slate-50 p-6">
        <LanguageSwitch className="absolute top-4 end-4" />
        {children}
      </div>
    </div>
  );
}
