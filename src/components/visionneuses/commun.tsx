"use client";

import { useEffect, useState } from "react";

/** Demande au site un lien Backblaze temporaire pour ce fichier (droits vérifiés côté serveur). */
export async function lienFichier(id: string): Promise<string> {
  const rep = await fetch(`/api/fichiers/${id}?format=json`, {
    cache: "no-store",
  });
  const corps = (await rep.json().catch(() => ({}))) as {
    url?: string;
    erreur?: string;
  };
  if (!rep.ok || !corps.url)
    throw new Error(corps.erreur ?? "Impossible d'ouvrir ce fichier.");
  return corps.url;
}

/** Télécharge le contenu du fichier en mémoire, avec la progression (0 → 1). */
export async function chargerContenu(
  url: string,
  progression: (p: number) => void,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const rep = await fetch(url, { signal });
  if (!rep.ok) throw new Error(`Chargement impossible (erreur ${rep.status}).`);
  const total = Number(rep.headers.get("content-length")) || 0;
  if (!rep.body || !total) return rep.arrayBuffer();
  const lecteur = rep.body.getReader();
  const resultat = new Uint8Array(total);
  let recu = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    resultat.set(value, recu);
    recu += value.length;
    progression(recu / total);
  }
  return resultat.buffer;
}

export type Etat =
  | { etape: "chargement"; progression?: number; message?: string }
  | { etape: "pret" }
  | { etape: "erreur"; message: string };

/** Lien temporaire du fichier, demandé une fois à l'ouverture. */
export function useLien(id: string) {
  const [lien, setLien] = useState<{ url?: string; erreur?: string }>({});
  useEffect(() => {
    let actif = true;
    lienFichier(id).then(
      (url) => actif && setLien({ url }),
      (e: Error) => actif && setLien({ erreur: e.message }),
    );
    return () => {
      actif = false;
    };
  }, [id]);
  return lien;
}

export function Superposition({ etat }: { etat: Etat }) {
  if (etat.etape === "pret") return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <div className="pointer-events-auto max-w-md bg-white/95 px-6 py-5 text-center text-sm shadow-sm ring-1 ring-neutral-200">
        {etat.etape === "erreur" ? (
          <p className="text-red-700">{etat.message}</p>
        ) : (
          <>
            <p className="text-neutral-700">
              {etat.message ?? "Chargement du fichier…"}
            </p>
            {etat.progression !== undefined && (
              <div className="mt-3 h-1 w-56 bg-neutral-200">
                <div
                  className="h-1 bg-neutral-900 transition-[width]"
                  style={{ width: `${Math.round(etat.progression * 100)}%` }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function BoutonOutil({
  children,
  onClick,
  titre,
  actif,
}: {
  children: React.ReactNode;
  onClick: () => void;
  titre: string;
  actif?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={titre}
      aria-label={titre}
      className={`flex h-9 min-w-9 items-center justify-center border px-2 text-sm ${
        actif
          ? "border-neutral-900 bg-neutral-900 text-white"
          : "border-neutral-300 bg-white hover:bg-neutral-100"
      }`}
    >
      {children}
    </button>
  );
}

export function BarreOutils({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute left-3 top-3 z-20 flex flex-wrap gap-1.5">
      {children}
    </div>
  );
}

export function pleinEcran(el: HTMLElement | null) {
  if (!el) return;
  if (document.fullscreenElement) void document.exitFullscreen();
  else void el.requestFullscreen?.();
}
