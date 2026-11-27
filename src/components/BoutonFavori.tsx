"use client";

import { useOptimistic, useTransition } from "react";
import { basculerFavori } from "@/app/actions/favoris";

export function BoutonFavori({
  travailId,
  favori,
  variante = "icone",
}: {
  travailId: string;
  favori: boolean;
  variante?: "icone" | "bouton";
}) {
  const [estFavori, setOptimiste] = useOptimistic(favori);
  const [, demarrer] = useTransition();

  function cliquer(e: React.MouseEvent) {
    e.preventDefault(); // la carte est un lien : on ne l'ouvre pas
    e.stopPropagation();
    demarrer(async () => {
      setOptimiste(!estFavori);
      await basculerFavori(travailId, !estFavori);
    });
  }

  const libelle = estFavori ? "Retirer des favoris" : "Ajouter aux favoris";
  const coeur = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
        fill={estFavori ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (variante === "bouton") {
    return (
      <button
        type="button"
        onClick={cliquer}
        aria-pressed={estFavori}
        className={`inline-flex items-center gap-2 border px-4 py-2.5 text-sm font-medium transition ${
          estFavori
            ? "border-red-600 text-red-600"
            : "border-neutral-900 hover:bg-neutral-100"
        }`}
      >
        {coeur}
        {estFavori ? "Dans mes favoris" : "Ajouter aux favoris"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={cliquer}
      aria-pressed={estFavori}
      aria-label={libelle}
      title={libelle}
      className={`grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-105 ${
        estFavori ? "text-red-600" : "text-neutral-800"
      }`}
    >
      {coeur}
    </button>
  );
}
