"use client";

import { useCallback, useEffect, useState } from "react";
import { urlImageVitrine, type PhotoAlbum } from "@/lib/vitrine";

/** Grille de photos ; un clic ouvre la photo en grand (flèches et Échap au clavier). */
export function GrillePhotos({ photos }: { photos: PhotoAlbum[] }) {
  const [ouverte, setOuverte] = useState<number | null>(null);
  const fermer = useCallback(() => setOuverte(null), []);
  const aller = useCallback(
    (pas: number) =>
      setOuverte((i) =>
        i === null ? null : (i + pas + photos.length) % photos.length,
      ),
    [photos.length],
  );

  useEffect(() => {
    if (ouverte === null) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer();
      if (e.key === "ArrowRight") aller(1);
      if (e.key === "ArrowLeft") aller(-1);
    };
    window.addEventListener("keydown", touche);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", touche);
      document.body.style.overflow = "";
    };
  }, [ouverte, fermer, aller]);

  const photo = ouverte === null ? null : photos[ouverte];

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setOuverte(i)}
              className="group block aspect-square w-full overflow-hidden bg-neutral-100"
              aria-label={p.legende ?? `Photo ${i + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={urlImageVitrine(p.image_cle, 400)!}
                alt={p.legende ?? ""}
                loading="lazy"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
              />
            </button>
          </li>
        ))}
      </ul>

      {photo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
          onClick={fermer}
        >
          <div className="flex items-center justify-between px-4 py-3 text-sm">
            <span className="tabular-nums text-neutral-400">
              {ouverte! + 1} / {photos.length}
            </span>
            <button
              type="button"
              onClick={fermer}
              className="px-3 py-1.5 hover:bg-white/10"
            >
              Fermer ✕
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urlImageVitrine(photo.image_cle, 1600)!}
              alt={photo.legende ?? ""}
              className="max-h-full max-w-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    aller(-1);
                  }}
                  className="absolute left-2 top-1/2 h-12 w-12 -translate-y-1/2 text-2xl hover:bg-white/10"
                  aria-label="Photo précédente"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    aller(1);
                  }}
                  className="absolute right-2 top-1/2 h-12 w-12 -translate-y-1/2 text-2xl hover:bg-white/10"
                  aria-label="Photo suivante"
                >
                  ›
                </button>
              </>
            )}
          </div>
          <p className="min-h-12 px-4 py-3 text-center text-sm text-neutral-300">
            {photo.legende}
          </p>
        </div>
      )}
    </>
  );
}
