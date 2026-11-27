"use client";

import { useState } from "react";
import { formaterTaille } from "@/lib/fichiers";

const LIMITE_ZIP = 1024 * 1024 * 1024; // au-delà, le navigateur risque de manquer de mémoire

export function TelechargerTout({
  titre,
  fichiers,
}: {
  titre: string;
  fichiers: { nom: string; url: string; taille: number }[];
}) {
  const [etat, setEtat] = useState<"repos" | "encours" | "erreur">("repos");
  const [progression, setProgression] = useState(0);
  const total = fichiers.reduce((s, f) => s + f.taille, 0);

  if (total > LIMITE_ZIP) {
    return (
      <p className="text-sm text-neutral-500">
        Ensemble trop lourd pour un ZIP ({formaterTaille(total)}) : télécharge
        les fichiers un par un.
      </p>
    );
  }

  async function telecharger() {
    setEtat("encours");
    setProgression(0);
    try {
      const { downloadZip } = await import("client-zip");
      let recus = 0;
      // Les fichiers sont lus un par un depuis le stockage puis assemblés dans le navigateur
      async function* sources() {
        const vus = new Map<string, number>();
        for (const f of fichiers) {
          const res = await fetch(f.url);
          if (!res.ok || !res.body)
            throw new Error("téléchargement impossible");
          const blob = await res.blob();
          recus += f.taille;
          setProgression(Math.round((recus / total) * 100));
          const n = vus.get(f.nom) ?? 0;
          vus.set(f.nom, n + 1);
          const nom =
            n === 0 ? f.nom : f.nom.replace(/(\.[^.]+)?$/, `-${n + 1}$1`);
          yield { name: nom, input: blob };
        }
      }
      const zip = await downloadZip(sources()).blob();
      const lien = document.createElement("a");
      lien.href = URL.createObjectURL(zip);
      lien.download = `${titre.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "travail"}.zip`;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
      setEtat("repos");
    } catch {
      setEtat("erreur");
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={telecharger}
        disabled={etat === "encours"}
        className="inline-flex items-center gap-2 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-60"
      >
        {etat === "encours"
          ? `Préparation du ZIP… ${progression} %`
          : `Tout télécharger (ZIP · ${formaterTaille(total)})`}
      </button>
      {etat === "erreur" && (
        <p className="text-sm text-red-700">
          Le téléchargement a échoué. Vérifie ta connexion et réessaie.
        </p>
      )}
    </div>
  );
}
