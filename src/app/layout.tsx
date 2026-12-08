import type { Metadata, Viewport } from "next";
import { Noto_Nastaliq_Urdu } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/components/i18n-provider";
import { isRtl } from "@/lib/i18n";
import { getPreferences } from "@/lib/i18n/server";

// Free Google font, downloaded at build time and served by the app itself (no outside requests).
const urduFont = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  variable: "--font-urdu",
});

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

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const prefs = await getPreferences();
  return (
    <html
      lang={prefs.locale}
      dir={isRtl(prefs.locale) ? "rtl" : "ltr"}
      data-text-size={prefs.textSize}
      data-contrast={prefs.contrast}
      className={urduFont.variable}
    >
      <body>
        <I18nProvider locale={prefs.locale}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
