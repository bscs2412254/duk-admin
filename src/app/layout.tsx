import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: { default: "DUK Admin Panel", template: "%s · DUK Admin" },
  description: "Dar-ul-Khushnud patient records, appointments and reminders",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0d7e74",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
