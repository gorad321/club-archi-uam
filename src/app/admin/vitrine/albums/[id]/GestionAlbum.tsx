"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ajouterPhotoAlbum,
  deplacerPhotoAlbum,
  enregistrerAlbum,
  envoyerImageVitrine,
  modifierLegendePhoto,
  supprimerAlbum,
  supprimerPhotoAlbum,
} from "@/app/actions/vitrine";
import { Bouton, Champ, Message } from "@/components/ui";
import { reduire } from "@/components/vitrine/ChampImage";
import { urlImageVitrine, type Album, type PhotoAlbum } from "@/lib/vitrine";

export function FormulaireAlbum({
  album,
  vientDEtreCree,
}: {
  album: Album | null;
  vientDEtreCree: boolean;
}) {
  const [etat, action, enCours] = useActionState(enregistrerAlbum, undefined);
  return (
    <form action={action} className="space-y-5">
      {album && <input type="hidden" name="id" value={album.id} />}
      <div className="grid gap-5 sm:grid-cols-[1fr_200px]">
        <Champ
          label="Titre de l'album"
          name="titre"
          defaultValue={album?.titre}
          required
          maxLength={150}
          placeholder="Atelier maquette"
        />
        <Champ
          label="Date (facultatif)"
          name="date_album"
          type="date"
          defaultValue={album?.date_album ?? ""}
        />
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-neutral-800">
          Description{" "}
          <span className="font-normal text-neutral-500">(facultatif)</span>
        </span>
        <textarea
          name="description"
          defaultValue={album?.description ?? ""}
          maxLength={1000}
          rows={3}
          className="w-full border border-neutral-300 px-3 py-2.5 text-[15px] outline-none focus:border-neutral-900"
        />
      </label>
      <label className="flex items-start gap-3 border border-neutral-200 bg-neutral-50 p-4 text-sm">
        <input
          type="checkbox"
          name="publie"
          defaultChecked={album?.publie ?? false}
          className="mt-0.5"
        />
        <span>
          <span className="font-medium">Publier</span>
          <span className="block text-neutral-600">
            Décoché : brouillon, visible seulement par les admins. Ajoute
            d&apos;abord les photos, puis publie.
          </span>
        </span>
      </label>
      {vientDEtreCree && !etat && (
        <Message type="succes">
          Album créé. Ajoute maintenant les photos ci-dessous.
        </Message>
      )}
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && <Message type="succes">{etat.succes}</Message>}
      <div className="max-w-xs">
        <Bouton type="submit" disabled={enCours}>
          {enCours
            ? "Enregistrement…"
            : album
              ? "Enregistrer"
              : "Créer l'album"}
        </Bouton>
      </div>
    </form>
  );
}

export function PhotosAlbum({
  albumId,
  photos,
}: {
  albumId: string;
  photos: PhotoAlbum[];
}) {
  const router = useRouter();
  const entree = useRef<HTMLInputElement>(null);
  const [progression, setProgression] = useState<{
    fait: number;
    total: number;
  } | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);

  async function ajouter(fichiers: FileList | null) {
    const liste = [...(fichiers ?? [])].filter((f) =>
      f.type.startsWith("image/"),
    );
    if (!liste.length) return;
    setErreurs([]);
    const problemes: string[] = [];
    setProgression({ fait: 0, total: liste.length });
    // Une photo après l'autre : envoi fiable même avec une connexion lente
    for (const [i, f] of liste.entries()) {
      try {
        const fd = new FormData();
        fd.set("image", await reduire(f), "image.jpg");
        const r = await envoyerImageVitrine(fd);
        if (r.erreur || !r.cle) throw new Error(r.erreur);
        const a = await ajouterPhotoAlbum(albumId, r.cle);
        if (a.erreur) throw new Error(a.erreur);
      } catch (e) {
        problemes.push(
          `${f.name} : ${e instanceof Error && e.message ? e.message : "envoi impossible"}`,
        );
      }
      setProgression({ fait: i + 1, total: liste.length });
    }
    setErreurs(problemes);
    setProgression(null);
    if (entree.current) entree.current.value = "";
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={!!progression}
          onClick={() => entree.current?.click()}
          className="bg-neutral-900 px-4 py-2.5 text-sm text-white hover:bg-neutral-700 disabled:opacity-60"
        >
          {progression
            ? `Envoi ${progression.fait} / ${progression.total}…`
            : "Ajouter des photos"}
        </button>
        <span className="text-sm text-neutral-500">
          Tu peux en choisir plusieurs d&apos;un coup. Elles sont réduites
          automatiquement.
        </span>
        <input
          ref={entree}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => ajouter(e.target.files)}
        />
      </div>
      {erreurs.length > 0 && (
        <div className="mt-4">
          <Message type="erreur">
            {erreurs.length} photo{erreurs.length > 1 ? "s" : ""} non
            ajoutée{erreurs.length > 1 ? "s" : ""} : {erreurs.join(" ; ")}
          </Message>
        </div>
      )}

      {photos.length > 0 ? (
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <CartePhoto
              key={p.id}
              photo={p}
              premiere={i === 0}
              derniere={i === photos.length - 1}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          Aucune photo dans cet album.
        </p>
      )}
    </div>
  );
}

function CartePhoto({
  photo,
  premiere,
  derniere,
}: {
  photo: PhotoAlbum;
  premiere: boolean;
  derniere: boolean;
}) {
  const [confirmer, setConfirmer] = useState(false);
  return (
    <li className="text-sm">
      <div className="relative aspect-square overflow-hidden bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={urlImageVitrine(photo.image_cle, 400)!}
          alt={photo.legende ?? ""}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        {premiere && (
          <span className="absolute left-2 top-2 bg-neutral-900 px-1.5 py-0.5 text-xs text-white">
            Couverture
          </span>
        )}
      </div>
      <form action={modifierLegendePhoto} className="mt-2 flex gap-1">
        <input type="hidden" name="id" value={photo.id} />
        <input
          name="legende"
          defaultValue={photo.legende ?? ""}
          maxLength={200}
          placeholder="Légende (facultatif)"
          className="min-w-0 flex-1 border border-neutral-300 px-2 py-1.5 text-sm outline-none focus:border-neutral-900"
        />
        <button
          type="submit"
          title="Enregistrer la légende"
          className="border border-neutral-300 px-2 hover:bg-neutral-100"
        >
          OK
        </button>
      </form>
      <div className="mt-1.5 flex items-center gap-1">
        {(["haut", "bas"] as const).map((sens) => (
          <form key={sens} action={deplacerPhotoAlbum}>
            <input type="hidden" name="id" value={photo.id} />
            <input type="hidden" name="sens" value={sens} />
            <button
              type="submit"
              disabled={sens === "haut" ? premiere : derniere}
              title={sens === "haut" ? "Avancer" : "Reculer"}
              className="h-7 w-7 border border-neutral-300 hover:bg-neutral-100 disabled:opacity-30"
            >
              {sens === "haut" ? "←" : "→"}
            </button>
          </form>
        ))}
        {confirmer ? (
          <form action={supprimerPhotoAlbum} className="ml-auto flex gap-1">
            <input type="hidden" name="id" value={photo.id} />
            <button
              type="submit"
              className="bg-red-700 px-2 py-1 text-xs text-white hover:bg-red-800"
            >
              Supprimer
            </button>
            <button
              type="button"
              onClick={() => setConfirmer(false)}
              className="px-1 text-xs text-neutral-500"
            >
              Non
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmer(true)}
            className="ml-auto text-xs text-red-700 underline underline-offset-4"
          >
            Retirer
          </button>
        )}
      </div>
    </li>
  );
}

export function SuppressionAlbum({ id }: { id: string }) {
  const [confirmer, setConfirmer] = useState(false);
  return (
    <div className="border-t border-neutral-200 pt-6 text-sm">
      {confirmer ? (
        <form
          action={supprimerAlbum}
          className="flex flex-wrap items-center gap-3"
        >
          <input type="hidden" name="id" value={id} />
          <span>Supprimer définitivement l&apos;album et toutes ses photos ?</span>
          <button
            type="submit"
            className="bg-red-700 px-3 py-1.5 text-white hover:bg-red-800"
          >
            Supprimer
          </button>
          <button
            type="button"
            onClick={() => setConfirmer(false)}
            className="text-neutral-500 hover:text-neutral-900"
          >
            Annuler
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmer(true)}
          className="text-red-700 underline underline-offset-4"
        >
          Supprimer cet album
        </button>
      )}
    </div>
  );
}
