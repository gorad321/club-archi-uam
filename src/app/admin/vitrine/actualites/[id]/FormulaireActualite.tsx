"use client";

import { useActionState, useState } from "react";
import {
  enregistrerActualite,
  supprimerActualite,
} from "@/app/actions/vitrine";
import { Bouton, Champ, ChampSelect, Message } from "@/components/ui";
import { ChampImage } from "@/components/vitrine/ChampImage";
import { EditeurTexte } from "@/components/vitrine/EditeurTexte";
import {
  CATEGORIES_ACTUALITE,
  urlImageVitrine,
  type Actualite,
  type CategorieActualite,
} from "@/lib/vitrine";

export function FormulaireActualite({
  actu,
  vientDEtreCreee,
  albums,
}: {
  actu: Actualite | null;
  vientDEtreCreee: boolean;
  albums: { id: string; titre: string; publie: boolean }[];
}) {
  const [etat, action, enCours] = useActionState(
    enregistrerActualite,
    undefined,
  );
  const [confirmer, setConfirmer] = useState(false);

  return (
    <div className="space-y-8">
      <form action={action} className="space-y-5">
        {actu && <input type="hidden" name="id" value={actu.id} />}
        <Champ
          label="Titre"
          name="titre"
          defaultValue={actu?.titre}
          required
          maxLength={200}
          placeholder="Visite du chantier du stade Abdoulaye Wade"
        />
        <ChampSelect
          label="Catégorie"
          name="categorie"
          defaultValue={actu?.categorie ?? "activites"}
          required
        >
          {(Object.keys(CATEGORIES_ACTUALITE) as CategorieActualite[]).map(
            (c) => (
              <option key={c} value={c}>
                {CATEGORIES_ACTUALITE[c].long}
              </option>
            ),
          )}
        </ChampSelect>
        <Champ
          label="Résumé (facultatif)"
          name="resume"
          defaultValue={actu?.resume ?? ""}
          maxLength={400}
          aide="Une ou deux phrases, affichées dans la liste des actualités et sur l'accueil."
        />
        <div className="grid gap-5 sm:grid-cols-3">
          <Champ
            label="Date (facultatif)"
            name="date_evenement"
            type="date"
            defaultValue={actu?.date_evenement ?? ""}
            aide="Événement, réunion ou date limite d'un concours. Vide pour une simple actualité."
          />
          <Champ
            label="Horaire (facultatif)"
            name="horaire"
            defaultValue={actu?.horaire ?? ""}
            maxLength={60}
            placeholder="10 h à 13 h"
          />
          <Champ
            label="Lieu (facultatif)"
            name="lieu"
            defaultValue={actu?.lieu ?? ""}
            maxLength={200}
            placeholder="Amphi A, campus de Diamniadio"
          />
        </div>
        <Champ
          label="Lien d'inscription ou d'informations (facultatif)"
          name="lien"
          type="url"
          defaultValue={actu?.lien ?? ""}
          maxLength={500}
          placeholder="https://forms.gle/…"
          aide="Ajoute un bouton « S'inscrire » tant que l'événement est à venir."
        />
        <ChampSelect
          label="Album photos lié (facultatif)"
          name="album_id"
          defaultValue={actu?.album_id ?? ""}
        >
          <option value="">Aucun</option>
          {albums.map((a) => (
            <option key={a.id} value={a.id}>
              {a.titre}
              {a.publie ? "" : " (brouillon)"}
            </option>
          ))}
        </ChampSelect>
        <p className="-mt-3 text-xs text-neutral-500">
          Une fois l&apos;événement passé, un bouton « Voir le retour en images »
          mène à cet album.
        </p>
        <ChampImage
          nom="image_cle"
          label="Image"
          cleInitiale={actu?.image_cle ?? null}
          urlInitiale={urlImageVitrine(actu?.image_cle ?? null, 800)}
        />
        <EditeurTexte
          nom="contenu"
          label="Texte complet (facultatif)"
          valeurInitiale={actu?.contenu ?? ""}
          lignes={14}
        />
        <label className="flex items-start gap-3 border border-neutral-200 bg-neutral-50 p-4 text-sm">
          <input
            type="checkbox"
            name="publie"
            defaultChecked={actu?.publie ?? false}
            className="mt-0.5"
          />
          <span>
            <span className="font-medium">Publier</span>
            <span className="block text-neutral-600">
              Décoché : brouillon, visible seulement par les admins.
            </span>
          </span>
        </label>
        {vientDEtreCreee && !etat && (
          <Message type="succes">Actualité créée.</Message>
        )}
        {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
        {etat?.succes && <Message type="succes">{etat.succes}</Message>}
        <div className="max-w-xs">
          <Bouton type="submit" disabled={enCours}>
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </Bouton>
        </div>
      </form>

      {actu && (
        <div className="border-t border-neutral-200 pt-6 text-sm">
          {confirmer ? (
            <form
              action={supprimerActualite}
              className="flex flex-wrap items-center gap-3"
            >
              <input type="hidden" name="id" value={actu.id} />
              <span>Supprimer définitivement cette actualité ?</span>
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
              Supprimer cette actualité
            </button>
          )}
        </div>
      )}
    </div>
  );
}
