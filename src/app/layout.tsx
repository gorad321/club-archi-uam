import type { Metadata } from "next";
import { Suspense } from "react";
import { GeistSans } from "geist/font/sans";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Club Architecture UAM",
    template: "%s · Club Architecture UAM",
  },
  description:
    "Plateforme de stockage et vitrine des travaux du Club Architecture de l'Université Amadou Mahtar Mbow.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${GeistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="flex-1">
          <Suspense fallback={<div className="min-h-[60vh]" />}>
            {children}
          </Suspense>
        </main>
        <footer className="border-t border-neutral-200 py-8 text-center text-xs text-neutral-500">
          Club Architecture · Université Amadou Mahtar Mbow
        </footer>
      </body>
    </html>
  );
}
