"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/i18n-provider";

const WARNING_SECONDS = 60;
const RENEW_EVERY_MS = 2 * 60_000;

/**
 * Auto-logout after inactivity (report §5). Mouse/keyboard activity keeps the session alive
 * by occasionally pinging the server (which renews the cookie); a warning is shown first.
 */
export function IdleLogout({ idleMinutes }: { idleMinutes: number }) {
  const lastActivity = useRef(0);
  const lastRenew = useRef(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const t = useT();

  useEffect(() => {
    const now = Date.now();
    lastActivity.current = now;
    lastRenew.current = now;
    const renew = () => {
      lastRenew.current = Date.now();
      void fetch("/api/auth/session", { cache: "no-store" }).catch(() => undefined);
    };
    const onActivity = () => {
      lastActivity.current = Date.now();
      if (Date.now() - lastRenew.current > RENEW_EVERY_MS) renew();
    };
    const events = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));

    const timer = setInterval(() => {
      const idleMs = Date.now() - lastActivity.current;
      const remaining = Math.ceil((idleMinutes * 60_000 - idleMs) / 1000);
      if (remaining <= 0) {
        clearInterval(timer);
        void logoutAction("idle");
      } else if (remaining <= WARNING_SECONDS) {
        setSecondsLeft(remaining);
      } else {
        setSecondsLeft(null);
      }
    }, 1000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      clearInterval(timer);
    };
  }, [idleMinutes]);

  return (
    <Dialog open={secondsLeft !== null} onClose={() => setSecondsLeft(null)} title={t("Are you still there?")} size="sm">
      <div className="flex items-start gap-3">
        <Clock className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <p className="text-sm text-slate-600">
          {t("For the safety of patient records you will be logged out in {n} seconds because of inactivity.", { n: secondsLeft ?? 0 })}
        </p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={() => void logoutAction()}>
          {t("Log out now")}
        </Button>
        <Button
          onClick={() => {
            setSecondsLeft(null);
            void fetch("/api/auth/session", { cache: "no-store" });
          }}
        >
          {t("Stay signed in")}
        </Button>
      </div>
    </Dialog>
  );
}
