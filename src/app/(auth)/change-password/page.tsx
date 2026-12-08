import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ChangePasswordForm } from "@/components/forms/change-password-form";
import { logoutAction } from "@/actions/auth";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Change password" };

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const t = await getT();
  return (
    <div className="w-full max-w-md">
      <h2 className="text-2xl font-bold text-slate-900">{t(user.mustChangePassword ? "Set a new password" : "Change password")}</h2>
      <p className="mt-1 text-slate-500">
        {t(
          user.mustChangePassword
            ? "For the safety of patient records, the initial password must be changed before you continue."
            : "Choose a new password for your account.",
        )}
      </p>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <ChangePasswordForm redirectOnSuccess />
      </div>
      <form action={logoutAction} className="mt-4 text-center">
        <button type="submit" className="text-sm text-slate-500 underline hover:text-slate-700">
          {t("Log out instead")}
        </button>
      </form>
    </div>
  );
}
