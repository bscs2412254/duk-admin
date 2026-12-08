"use client";

import { useState, type ReactNode } from "react";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useT } from "@/components/i18n-provider";

interface FormDialogProps {
  title: string;
  description?: string;
  triggerLabel?: string;
  mode?: "create" | "edit";
  size?: "sm" | "md" | "lg" | "xl";
  triggerVariant?: "primary" | "outline" | "ghost" | "secondary";
  triggerSize?: "sm" | "md";
  iconOnly?: boolean;
  /** Render prop: receives `close` to call after a successful save. */
  children: (close: () => void) => ReactNode;
}

/** A button that opens a form in a modal dialog. */
export function FormDialog({ title, description, triggerLabel, mode = "create", size = "lg", triggerVariant, triggerSize = "md", iconOnly, children }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const t = useT();
  const label = t(triggerLabel ?? (mode === "create" ? "Add" : "Edit"));
  return (
    <>
      <Button
        variant={triggerVariant ?? (mode === "create" ? "primary" : "ghost")}
        size={triggerSize}
        icon={mode === "create" ? <Plus className="size-4" /> : <Pencil className="size-4" />}
        onClick={() => setOpen(true)}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
      >
        {iconOnly ? null : label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t(title)} description={description ? t(description) : undefined} size={size}>
        {open && children(() => setOpen(false))}
      </Dialog>
    </>
  );
}
