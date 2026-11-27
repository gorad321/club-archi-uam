"use client";

import { useState } from "react";
import { Markdown } from "@/components/Markdown";

/** Zone de texte avec aperçu. Mise en forme simple (Markdown), expliquée sous la zone. */
export function EditeurTexte({
  nom,
  label,
  valeurInitiale,
  lignes = 18,
}: {
  nom: string;
  label: string;
  valeurInitiale: string;
  lignes?: number;
}) {
  const [texte, setTexte] = useState(valeurInitiale);
  const [onglet, setOnglet] = useState<"ecrire" | "apercu">("ecrire");

  return (
    <div>
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <span className="text-sm font-medium text-neutral-800">{label}</span>
        <div className="flex text-xs">
          {(
            [
              ["ecrire", "Écrire"],
              ["apercu", "Aperçu"],
            ] as const
          ).map(([o, l]) => (
            <button
              key={o}
              type="button"
              onClick={() => setOnglet(o)}
              className={`border px-3 py-1 ${
                onglet === o
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-300 hover:bg-neutral-100"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <textarea
        name={nom}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        rows={lignes}
        className={`w-full border border-neutral-300 bg-white px-3 py-2.5 font-mono text-sm leading-relaxed outline-none focus:border-neutral-900 ${
          onglet === "apercu" ? "hidden" : ""
        }`}
      />
      {onglet === "apercu" && (
        <div className="min-h-48 border border-neutral-200 bg-white p-5">
          {texte.trim() ? (
            <Markdown texte={texte} />
          ) : (
            <p className="text-sm text-neutral-400">Rien à afficher.</p>
          )}
        </div>
      )}
      <details className="mt-2 text-xs text-neutral-500">
        <summary className="cursor-pointer select-none">
          Mise en forme : comment faire ?
        </summary>
        <div className="mt-2 grid gap-x-6 gap-y-1 font-mono sm:grid-cols-2">
          <span>## Titre de section</span>
          <span>**texte en gras**</span>
          <span>*texte en italique*</span>
          <span>- élément de liste</span>
          <span>1. liste numérotée</span>
          <span>[texte du lien](https://…)</span>
        </div>
        <p className="mt-2">
          Laisse une ligne vide entre deux paragraphes. Clique sur « Aperçu »
          pour voir le résultat.
        </p>
      </details>
    </div>
  );
}
