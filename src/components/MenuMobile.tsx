"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Menu des rubriques sur téléphone et tablette (caché sur grand écran). */
export function MenuMobile({
  liens,
}: {
  liens: readonly (readonly [string, string])[];
}) {
  const [ouvert, setOuvert] = useState(false);
  const chemin = usePathname();
  const [vu, setVu] = useState(chemin);
  if (chemin !== vu) {
    setVu(chemin);
    setOuvert(false); // on ferme le menu après chaque changement de page
  }

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [ouvert]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"}
        className="-ml-2 flex h-9 w-9 items-center justify-center hover:bg-neutral-100"
      >
        <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
          {ouvert ? (
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          ) : (
            <path
              d="M3 6h14M3 10h14M3 14h14"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          )}
        </svg>
      </button>
      {ouvert && (
        <nav className="absolute inset-x-0 top-16 border-b border-neutral-200 bg-white shadow-lg">
          <ul className="mx-auto max-w-6xl px-6 py-2">
            {liens.map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  className={`block border-b border-neutral-100 py-3.5 text-[15px] last:border-0 ${
                    chemin.startsWith(href)
                      ? "font-medium text-neutral-900"
                      : "text-neutral-700"
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
