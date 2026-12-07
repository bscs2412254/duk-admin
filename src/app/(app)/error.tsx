"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <div className="mx-auto w-fit rounded-full bg-red-50 p-3 text-red-600">
        <AlertTriangle className="size-7" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">Something went wrong</h1>
      <p className="mt-2 text-slate-500">The page could not be loaded. Your data is safe. Please try again, and if the problem continues contact the system administrator.</p>
      {error.digest && <p className="mt-2 text-xs text-slate-400">Reference: {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={reset} icon={<RotateCcw className="size-4" />}>
          Try again
        </Button>
        <LinkButton href="/dashboard" variant="outline">
          Go to dashboard
        </LinkButton>
      </div>
    </div>
  );
}
