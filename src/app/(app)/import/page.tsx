import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/current-user";
import { IMPORT_COLUMNS } from "@/lib/services/import";
import { Card, CardHeader, PageHeader } from "@/components/ui/misc";
import { AnchorButton } from "@/components/ui/button";
import { ImportForm } from "./import-form";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Import register" };

export default async function ImportPage() {
  await requireUser("admin");
  const t = await getT();
  return (
    <>
      <PageHeader
        title={t("Import from the paper register")}
        description={t("Type the register into Excel, save it as CSV, and import all patients at once. Every row is checked first; nothing is saved until the whole file is valid.")}
        actions={<AnchorButton href="/api/import/template">{t("Download CSV template")}</AnchorButton>}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title={t("Upload CSV")} />
          <div className="p-5">
            <ImportForm />
          </div>
        </Card>
        <Card>
          <CardHeader title={t("Columns")} description={t("First row must contain these column names.")} />
          <ul className="space-y-1 p-5 font-mono text-sm" dir="ltr">
            {IMPORT_COLUMNS.map((c, i) => (
              <li key={c} className={i < 8 ? "text-slate-900" : "text-slate-500"}>
                {c}
                {i < 8 ? " *" : ""}
              </li>
            ))}
          </ul>
          <p className="px-5 pb-5 text-xs text-slate-500">
            {t("* required. Dates as YYYY-MM-DD or DD/MM/YYYY. Gender: Male/Female/Other (or M/F). Phone like 0300-1234567.")}
          </p>
        </Card>
      </div>
    </>
  );
}
