"use client";

import { useRef, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/i18n-provider";

/**
 * A GET form for list filters: the URL holds the filter state (shareable, back-button friendly).
 * Selects submit immediately on change; the search box submits on Enter.
 */
export function FilterBar({ action, children, searchName = "search", searchValue, searchPlaceholder, clearHref }: {
  action: string;
  children?: ReactNode;
  searchName?: string;
  searchValue?: string;
  searchPlaceholder?: string;
  clearHref?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const t = useT();
  return (
    <form
      ref={ref}
      action={action}
      method="get"
      role="search"
      className="flex flex-wrap items-end gap-3 border-b border-slate-100 px-5 py-4"
      onChange={(e) => {
        if ((e.target as unknown as HTMLElement).tagName === "SELECT" || (e.target as unknown as HTMLInputElement).type === "month" || (e.target as unknown as HTMLInputElement).type === "date") ref.current?.requestSubmit();
      }}
    >
      {searchPlaceholder !== undefined && (
        <div className="relative min-w-[16rem] flex-1">
          <label htmlFor="filter-search" className="sr-only">
            {t("Search")}
          </label>
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            id="filter-search"
            name={searchName}
            defaultValue={searchValue}
            placeholder={searchPlaceholder ? t(searchPlaceholder) : undefined}
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white pe-3 ps-9 text-[0.95rem] shadow-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none"
          />
        </div>
      )}
      {children}
      <button type="submit" className="h-10 rounded-lg bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-900">
        {t("Apply")}
      </button>
      {clearHref && (
        <Link href={clearHref} className="flex h-10 items-center gap-1 px-2 text-sm text-slate-500 hover:text-slate-800">
          <X className="size-4" /> {t("Clear")}
        </Link>
      )}
    </form>
  );
}

export function FilterSelect({ label, name, value, options }: { label: string; name: string; value?: string; options: { value: string; label: string }[] }) {
  const t = useT();
  return (
    <div>
      <label htmlFor={`f-${name}`} className="mb-1 block text-xs font-medium text-slate-500">
        {t(label)}
      </label>
      <select
        id={`f-${name}`}
        name={name}
        defaultValue={value ?? ""}
        className="block h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {t(o.label)}
          </option>
        ))}
      </select>
    </div>
  );
}
