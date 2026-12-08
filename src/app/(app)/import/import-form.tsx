"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileCheck2, Upload } from "lucide-react";
import { importPatientsAction } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { FormError, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { ImportRowError } from "@/lib/services/import";
import { useT } from "@/components/i18n-provider";

interface Result {
  imported: number;
  valid: number;
  errors: ImportRowError[];
  preview: { fullName: string; guardianName: string; conditionCategory: string }[];
}

export function ImportForm() {
  const [text, setText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const t = useT();

  async function onFile(file: File | undefined) {
    setResult(null);
    setError(null);
    if (!file) return;
    if (file.size > 2_000_000) {
      setError("File is too large (max 2 MB)");
      return;
    }
    setFileName(file.name);
    setText(await file.text());
  }

  function run(dryRun: boolean) {
    if (!text) return;
    setError(null);
    start(async () => {
      const res = await importPatientsAction(text, dryRun);
      if (!res.ok) {
        setError(res.error);
        setResult(null);
        return;
      }
      setResult(res.data ?? null);
      if (!dryRun && res.data?.imported) {
        toast.success(t("{n} patients imported", { n: res.data.imported }));
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      <Input type="file" accept=".csv,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} className="file:me-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm" aria-label={t("CSV file")} />
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => run(true)} disabled={!text} loading={pending} icon={<FileCheck2 className="size-4" />}>
          {t("1. Check file")}
        </Button>
        <Button onClick={() => run(false)} disabled={!text || !result || result.errors.length > 0 || result.imported > 0} loading={pending} icon={<Upload className="size-4" />}>
          {result && !result.errors.length && !result.imported ? t("2. Import {n} patients", { n: result.valid }) : t("2. Import")}
        </Button>
      </div>

      {result && result.imported > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5" /> {t("{n} patients from {file} were imported and given Patient IDs.", { n: result.imported, file: fileName })}
        </div>
      )}

      {result && result.imported === 0 && result.errors.length === 0 && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <p className="font-medium">{t("All {n} rows are valid. Click Import to save them.", { n: result.valid })}</p>
          <ul className="mt-2 list-disc ps-5">
            {result.preview.map((p, i) => (
              <li key={i}>
                {t("{name}, guardian {guardian} ({condition})", { name: p.fullName, guardian: p.guardianName, condition: t(p.conditionCategory) })}
              </li>
            ))}
            {result.valid > result.preview.length && <li>{t("…and {n} more", { n: result.valid - result.preview.length })}</li>}
          </ul>
        </div>
      )}

      {result && result.errors.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-medium">
            {t("{n} row(s) need fixing ({valid} valid). Nothing was saved. Correct the file and check again.", { n: result.errors.length, valid: result.valid })}
          </p>
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
            {result.errors.map((e) => (
              <li key={e.row} className="rounded bg-white px-3 py-2 ring-1 ring-red-100">
                <p className="font-semibold">
                  {t("Row {row}: {name}", { row: e.row, name: e.name })}
                </p>
                <ul className="mt-1 list-disc ps-5 text-red-700">
                  {Object.entries(e.errors).map(([field, msg]) => (
                    <li key={field}>
                      <span className="font-mono text-xs">{field}</span>: {t(msg)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
