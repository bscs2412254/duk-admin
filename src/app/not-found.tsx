import { SearchX } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <div className="rounded-full bg-slate-100 p-3 text-slate-500">
        <SearchX className="size-7" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{t("Page not found")}</h1>
      <p className="mt-2 max-w-md text-slate-500">{t("The record or page you are looking for does not exist or may have been removed.")}</p>
      <LinkButton href="/dashboard" className="mt-6">
        {t("Back to dashboard")}
      </LinkButton>
    </div>
  );
}
