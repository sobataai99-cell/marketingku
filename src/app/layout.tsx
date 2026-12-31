import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import SidebarLoader, { SidebarSkeleton } from "@/components/SidebarLoader";
import FormErrorBanner from "@/components/FormErrorBanner";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MarketingKu — Marketing, Lead & Sales",
  description:
    "MarketingKu: satu alur dari aktivitas marketing di semua kanal, menjadi lead, dirawat lewat CRM, lalu ditarik ke pipeline sales sampai closing.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-ivory text-slate-900">
        <Suspense fallback={<SidebarSkeleton />}>
          <SidebarLoader />
        </Suspense>
        <div className="pb-16 lg:pb-0 lg:pl-64">
          <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
            <Suspense fallback={null}>
              <FormErrorBanner />
            </Suspense>
            {children}
          </main>
          <footer className="print:hidden mx-auto w-full max-w-6xl px-4 pb-8 text-center text-xs leading-relaxed text-slate-400 sm:px-6">
            <p className="font-semibold text-slate-500">by Rancang Alur — Rancang Sistem Sesuai Alurmu</p>
            <p className="mt-1">
              MarketingKu Tahap 1 — data contoh awal ditandai sebagai contoh. Semua data tersimpan di
              database, bukan di HP atau spreadsheet pribadi. Sinkronisasi otomatis kanal masuk Tahap 2.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
