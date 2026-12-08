"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarDays,
  DatabaseBackup,
  FileUp,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  ReceiptText,
  ScrollText,
  Settings,
  Stethoscope,
  Users,
  UserCog,
  X,
} from "lucide-react";
import { cn } from "@/lib/format";
import { can } from "@/lib/permissions";
import type { RoleName } from "@/lib/constants";
import { logoutAction } from "@/actions/auth";
import { ReminderPoller } from "@/components/shell/reminder-poller";
import { IdleLogout } from "@/components/shell/idle-logout";
import { Badge, STATUS_TONE } from "@/components/ui/misc";
import { useT } from "@/components/i18n-provider";
import { LanguageSwitch } from "@/components/preferences-controls";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Records",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard className="size-5" /> },
      { href: "/patients", label: "Patients", icon: <Users className="size-5" /> },
      { href: "/appointments", label: "Appointments", icon: <CalendarDays className="size-5" /> },
      { href: "/medicines", label: "Medicines", icon: <Pill className="size-5" /> },
      { href: "/bills", label: "Medical bills", icon: <ReceiptText className="size-5" /> },
      { href: "/doctors", label: "Doctors", icon: <Stethoscope className="size-5" /> },
      { href: "/reports", label: "Reports", icon: <BarChart3 className="size-5" /> },
    ],
  },
  {
    section: "Administration",
    items: [
      { href: "/import", label: "Import register", icon: <FileUp className="size-5" />, adminOnly: true },
      { href: "/users", label: "Users & roles", icon: <UserCog className="size-5" />, adminOnly: true },
      { href: "/audit-log", label: "Audit log", icon: <ScrollText className="size-5" />, adminOnly: true },
      { href: "/backup", label: "Backup & export", icon: <DatabaseBackup className="size-5" />, adminOnly: true },
      { href: "/settings/account", label: "My account", icon: <Settings className="size-5" /> },
    ],
  },
];

interface ShellProps {
  user: { fullName: string; username: string; role: RoleName };
  idleMinutes: number;
  children: ReactNode;
}

export function AppShell({ user, idleMinutes, children }: ShellProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isAdmin = can(user.role, "admin");
  const t = useT();

  const nav = (
    <nav className="sidebar-scroll flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label={t("Main menu")}>
      {NAV.map((group) => {
        const items = group.items.filter((i) => !i.adminOnly || isAdmin);
        if (!items.length) return null;
        return (
          <div key={group.section}>
            <p className="mb-2 px-3 text-[0.7rem] font-semibold uppercase tracking-wider text-slate-400">{t(group.section)}</p>
            <ul className="space-y-1">
              {items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.95rem] font-medium transition-colors",
                        active ? "bg-brand-600 text-white shadow-sm" : "text-slate-300 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      {item.icon}
                      {t(item.label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-3 px-5 py-5">
      <div className="rounded-xl bg-brand-500 p-2 text-white">
        <HeartPulse className="size-6" />
      </div>
      <div>
        <p className="font-bold leading-tight text-white">{t("Dar-ul-Khushnud")}</p>
        <p className="text-xs text-slate-400">{t("Admin Panel")}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only z-[70] rounded-lg bg-brand-600 px-4 py-2 font-medium text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("Skip to main content")}
      </a>
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-ink-950 lg:flex">
        {brand}
        {nav}
        <p className="px-5 pb-4 text-xs text-slate-500">
          <Activity className="me-1 inline size-3" />
          {t("Reminders active")}
        </p>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setOpen(false)} aria-hidden />
          <aside className="relative flex h-full w-72 flex-col bg-ink-950">
            <button type="button" onClick={() => setOpen(false)} className="absolute top-5 end-4 text-slate-400 hover:text-white" aria-label={t("Close menu")}>
              <X className="size-6" />
            </button>
            {brand}
            <LanguageSwitch dark className="mx-5 mb-2 w-fit" />
            {nav}
          </aside>
        </div>
      )}

      <div className="lg:ps-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label={t("Open menu")}>
            <Menu className="size-6" />
          </button>
          <div className="flex-1" />
          <LanguageSwitch className="hidden sm:flex" />
          <ReminderPoller />
          <div className="hidden text-end sm:block">
            <p className="text-sm font-semibold text-slate-800">{user.fullName}</p>
            <p className="text-xs text-slate-500" dir="ltr">
              @{user.username}
            </p>
          </div>
          <Badge tone={STATUS_TONE[user.role]}>{t(user.role === "ADMIN" ? "Admin" : user.role === "STAFF" ? "Staff" : "Viewer")}</Badge>
          <form action={logoutAction}>
            <button type="submit" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              <LogOut className="size-4" />
              <span className="hidden sm:inline">{t("Logout")}</span>
            </button>
          </form>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 focus:outline-none sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
      <IdleLogout idleMinutes={idleMinutes} />
    </div>
  );
}
