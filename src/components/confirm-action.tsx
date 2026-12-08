"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { useT } from "@/components/i18n-provider";

interface ConfirmActionProps {
  action: () => Promise<ActionResult<unknown>>;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  successMessage?: string;
  /** Where to navigate after success (otherwise the page is refreshed). */
  redirectTo?: string;
  trigger?: ReactNode;
  triggerLabel?: string;
  triggerVariant?: "danger" | "outline" | "ghost" | "secondary";
  size?: "sm" | "md";
  danger?: boolean;
  iconOnly?: boolean;
}

/** A button that asks for confirmation in a modal before running a (usually destructive) action. */
export function ConfirmAction({
  action,
  title,
  description,
  confirmLabel = "Delete",
  successMessage = "Deleted",
  redirectTo,
  triggerLabel = "Delete",
  triggerVariant = "ghost",
  size = "sm",
  danger = true,
  iconOnly,
}: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();
  const t = useT();

  function confirm() {
    setError(null);
    start(async () => {
      const res = await action();
      if (res.ok) {
        setOpen(false);
        toast.success(res.message ?? successMessage);
        if (redirectTo) router.push(redirectTo);
        else router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <>
      <Button
        variant={triggerVariant}
        size={size}
        onClick={() => setOpen(true)}
        icon={danger ? <Trash2 className="size-4" /> : undefined}
        className={danger && triggerVariant === "ghost" ? "text-red-600 hover:bg-red-50 hover:text-red-700" : undefined}
        aria-label={iconOnly ? t(triggerLabel) : undefined}
        title={iconOnly ? t(triggerLabel) : undefined}
      >
        {iconOnly ? null : t(triggerLabel)}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t(title)} size="sm" locked={pending}>
        <div className="flex gap-3">
          {danger && (
            <div className="h-fit rounded-full bg-red-50 p-2 text-red-600">
              <AlertTriangle className="size-5" />
            </div>
          )}
          <div className="text-sm text-slate-600">{typeof description === "string" ? t(description) : description}</div>
        </div>
        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t(error)}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            {t("Cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={confirm} loading={pending}>
            {t(confirmLabel)}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
