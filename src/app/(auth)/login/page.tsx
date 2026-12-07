import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = sp.idle ? "You were logged out after a period of inactivity." : sp.expired ? "Your session expired. Please log in again." : null;
  return <LoginForm next={sp.next ?? ""} notice={notice} />;
}
