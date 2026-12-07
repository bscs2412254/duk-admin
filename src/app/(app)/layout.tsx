import { requireUser } from "@/lib/auth/current-user";
import { idleMinutes } from "@/lib/auth/session";
import { AppShell } from "@/components/shell/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AppShell user={{ fullName: user.fullName, username: user.username, role: user.role }} idleMinutes={idleMinutes()}>
      {children}
    </AppShell>
  );
}
