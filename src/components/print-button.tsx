"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/i18n-provider";

export function PrintButton() {
  const t = useT();
  return (
    <Button onClick={() => window.print()} icon={<Printer className="size-4" />}>
      {t("Print / Save as PDF")}
    </Button>
  );
}
