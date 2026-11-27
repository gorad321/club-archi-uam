import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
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
        <footer className="border-t border-neutral-200 py-8 text-xs text-neutral-500">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
            <p>Club Architecture · Université Amadou Mahtar Mbow</p>
            <nav className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/le-club" className="hover:text-neutral-900">
                Le club
              </Link>
              <Link href="/actualites" className="hover:text-neutral-900">
                Actualités
              </Link>
              <Link href="/contribuer" className="hover:text-neutral-900">
                Comment contribuer
              </Link>
              <Link href="/reglement" className="hover:text-neutral-900">
                Règlement
              </Link>
              <Link href="/contact" className="hover:text-neutral-900">
                Contact
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
