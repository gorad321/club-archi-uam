"use client";

import { useRef, useState } from "react";
import { envoyerImageVitrine } from "@/app/actions/vitrine";

/** Réduit l'image dans le navigateur (2000 px max, JPEG) : envoi rapide même en 4G. */
export async function reduire(fichier: File): Promise<Blob> {
  const bitmap = await createImageBitmap(fichier, {
    imageOrientation: "from-image",
  });
  const echelle = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * echelle);
  canvas.height = Math.round(bitmap.height * echelle);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((ok, ko) =>
    canvas.toBlob(
      (b) => (b ? ok(b) : ko(new Error("conversion impossible"))),
      "image/jpeg",
      0.86,
    ),
  );
}

/**
 * Choix d'une image (photo d'un membre, image d'une actualité).
 * L'image est envoyée tout de suite ; sa clé est placée dans un champ caché du formulaire.
 */
export function ChampImage({
  nom,
  label,
  cleInitiale,
  urlInitiale,
  forme = "paysage",
}: {
  nom: string;
  label: string;
  cleInitiale: string | null;
  urlInitiale: string | null;
  forme?: "paysage" | "portrait";
}) {
  const entree = useRef<HTMLInputElement>(null);
  const [cle, setCle] = useState(cleInitiale ?? "");
  const [apercu, setApercu] = useState(urlInitiale);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setErreur(null);
    if (!fichier.type.startsWith("image/")) {
      setErreur("Choisis une image (JPG, PNG ou WebP).");
      return;
    }
    setEnvoi(true);
    try {
      const reduite = await reduire(fichier);
      const fd = new FormData();
      fd.set("image", reduite, "image.jpg");
      const r = await envoyerImageVitrine(fd);
      if (r.erreur || !r.cle) throw new Error(r.erreur ?? "Envoi impossible.");
      setCle(r.cle);
      setApercu(URL.createObjectURL(reduite));
    } catch (e) {
      setErreur(
        e instanceof Error && e.message
          ? e.message
          : "Envoi impossible. Réessaie.",
      );
    } finally {
      setEnvoi(false);
      if (entree.current) entree.current.value = "";
    }
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-neutral-800">
        {label}{" "}
        <span className="font-normal text-neutral-500">(facultatif)</span>
      </span>
      <input type="hidden" name={nom} value={cle} />
      <div className="flex items-start gap-4">
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden bg-neutral-100 text-xs text-neutral-400 ${
            forme === "portrait" ? "h-28 w-24" : "h-28 w-44"
          }`}
        >
          {apercu ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={apercu} alt="" className="h-full w-full object-cover" />
          ) : (
            "Aucune image"
          )}
        </div>
        <div className="space-y-2 text-sm">
          <button
            type="button"
            disabled={envoi}
            onClick={() => entree.current?.click()}
            className="border border-neutral-300 px-3 py-1.5 hover:bg-neutral-100 disabled:opacity-50"
          >
            {envoi ? "Envoi…" : apercu ? "Changer" : "Choisir une image"}
          </button>
          {apercu && !envoi && (
            <button
              type="button"
              onClick={() => {
                setCle("");
                setApercu(null);
              }}
              className="block text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
            >
              Retirer
            </button>
          )}
          {erreur && <p className="text-red-700">{erreur}</p>}
          <input
            ref={entree}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => choisir(e.target.files?.[0])}
          />
        </div>
      </div>
    </div>
  );
}
