"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LIENS = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/validation", label: "Validation" },
  { href: "/admin/comptes", label: "Comptes" },
  { href: "/admin/tags", label: "Tags" },
  { href: "/admin/vitrine", label: "Vitrine" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/stockage", label: "Stockage" },
  { href: "/admin/journal", label: "Journal" },
];

export function NavAdmin() {
  const chemin = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-neutral-200 text-sm">
      {LIENS.map((l) => {
        const actif =
          l.href === "/admin" ? chemin === "/admin" : chemin.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 transition ${
              actif
                ? "border-neutral-900 font-medium text-neutral-900"
                : "border-transparent text-neutral-500 hover:text-neutral-900"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
