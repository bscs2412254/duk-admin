import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
  params: Record<string, string | undefined>;
}

export async function Pagination({ total, page, pageSize, basePath, params }: PaginationProps) {
  const t = await getT();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const linkCls = "inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50";
  const disabledCls = "pointer-events-none opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
      <p>
        {t("Showing {from}–{to} of {total}", { from, to, total })}
      </p>
      <div className="flex items-center gap-2">
        <Link href={href(page - 1)} className={cn(linkCls, page <= 1 && disabledCls)} aria-disabled={page <= 1}>
          <ChevronLeft className="size-4 rtl:rotate-180" /> {t("Previous")}
        </Link>
        <span>{t("Page {page} of {pages}", { page, pages })}</span>
        <Link href={href(page + 1)} className={cn(linkCls, page >= pages && disabledCls)} aria-disabled={page >= pages}>
          {t("Next")} <ChevronRight className="size-4 rtl:rotate-180" />
        </Link>
      </div>
    </div>
  );
}
