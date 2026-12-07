import { HeartPulse, ShieldCheck } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-ink-950 p-12 text-white lg:flex">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-brand-600/30 blur-3xl" aria-hidden />
        <div className="absolute -bottom-32 -left-16 size-96 rounded-full bg-brand-400/20 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-3">
          <div className="rounded-xl bg-brand-500 p-2.5">
            <HeartPulse className="size-7" />
          </div>
          <div>
            <p className="text-lg font-bold">Dar-ul-Khushnud</p>
            <p className="text-sm text-slate-400">Admin Panel</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-bold">Every patient&apos;s record, one click away.</h1>
          <p className="mt-4 text-lg text-slate-300">
            Medical history, medicines, bills, BMI and doctor appointments, sorted, searchable and backed up, with reminders so no visit is missed.
          </p>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-slate-400">
          <ShieldCheck className="size-4" />
          Confidential patient information. Authorised staff only.
        </p>
      </div>
      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6">{children}</div>
    </div>
  );
}
