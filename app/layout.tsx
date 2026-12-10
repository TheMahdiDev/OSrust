import type { Metadata } from "next";
import "./globals.css";
import { ProgressProvider } from "@/lib/progress";
import { Header, SiteFooter } from "@/components/Chrome";

export const metadata: Metadata = {
  title: {
    default: "راهنمای جامع ساخت سیستم‌عامل با راست (Rust)",
    template: "%s | راهنمای ساخت سیستم‌عامل با راست",
  },
  description:
    "یک راهنمای فارسی و گام‌به‌گام برای ساخت سیستم‌عامل و کِرنل باره‌متال با زبان Rust: از باینری no_std و بوت UEFI تا وقفه‌ها، صفحه‌بندی حافظه، تخصیص‌دهنده‌ها، async/await و SMP.",
  authors: [{ name: "مهدی ولایتی", url: "https://t.me/TheMahdiDev" }],
  creator: "مهدی ولایتی (t.me/TheMahdiDev)",
  keywords: [
    "سیستم عامل",
    "Rust",
    "کِرنل",
    "OS Development",
    "بارگذار",
    "UEFI",
    "SMP",
    "صفحه‌بندی",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <ProgressProvider>
          <Header />
          {children}
          <SiteFooter />
        </ProgressProvider>
      </body>
    </html>
  );
}
