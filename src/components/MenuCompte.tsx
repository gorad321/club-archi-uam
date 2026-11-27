"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MenuCompte({
  nom,
  membre,
  children,
}: {
  nom: string;
  membre: boolean;
  children: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const chemin = usePathname();
  const [cheminPrecedent, setCheminPrecedent] = useState(chemin);

  // Referme le menu quand on change de page
  if (chemin !== cheminPrecedent) {
    setCheminPrecedent(chemin);
    setOuvert(false);
  }

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !ref.current?.contains(e.target as Node)
      )
        setOuvert(false);
    };
    document.addEventListener("mousedown", fermer);
    document.addEventListener("keydown", fermer);
    return () => {
      document.removeEventListener("mousedown", fermer);
      document.removeEventListener("keydown", fermer);
    };
  }, [ouvert]);

  const lien = "block px-4 py-2.5 text-neutral-800 hover:bg-neutral-50";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-haspopup="menu"
        className="inline-flex max-w-48 items-center gap-1.5 text-neutral-700 hover:text-neutral-900"
      >
        <span className="truncate">{nom}</span>
        <svg
          viewBox="0 0 20 20"
          className={`h-4 w-4 transition ${ouvert ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path
            d="M5 7.5l5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      </button>
      {ouvert && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-3 w-56 border border-neutral-200 bg-white py-1 text-sm shadow-lg"
        >
          <Link href="/galerie" className={`${lien} sm:hidden`}>
            Galerie
          </Link>
          {membre && (
            <Link href="/travaux/nouveau" className={`${lien} md:hidden`}>
              Proposer un travail
            </Link>
          )}
          <Link href="/favoris" className={lien}>
            Mes favoris
          </Link>
          {membre && (
            <Link href="/mes-travaux" className={lien}>
              Mes travaux
            </Link>
          )}
          <Link href="/compte" className={lien}>
            Mon compte
          </Link>
          <div className="my-1 border-t border-neutral-100" />
          {children}
        </div>
      )}
    </div>
  );
}
