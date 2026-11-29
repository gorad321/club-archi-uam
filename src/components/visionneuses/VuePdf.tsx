"use client";

import { Superposition, useLien } from "./commun";

/**
 * PDF : lecteur intégré du navigateur (Chrome, Edge, Firefox, Safari) :
 * zoom, recherche dans le texte, miniatures des pages, impression.
 */
export default function VuePdf({ id, nom }: { id: string; nom: string }) {
  const lien = useLien(id);
  return (
    <div className="relative h-full w-full bg-neutral-100">
      {lien.url && (
        <iframe
          src={lien.url}
          title={nom}
          className="absolute inset-0 h-full w-full border-0"
        />
      )}
      <Superposition
        etat={
          lien.erreur
            ? { etape: "erreur", message: lien.erreur }
            : lien.url
              ? { etape: "pret" }
              : { etape: "chargement" }
        }
      />
    </div>
  );
}
