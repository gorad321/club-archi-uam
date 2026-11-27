"use client";

import { useActionState, useState } from "react";
import {
  enregistrerActualite,
  supprimerActualite,
} from "@/app/actions/vitrine";
import { Bouton, Champ, Message } from "@/components/ui";
import { ChampImage } from "@/components/vitrine/ChampImage";
import { EditeurTexte } from "@/components/vitrine/EditeurTexte";
import { urlImageVitrine, type Actualite } from "@/lib/vitrine";

export function FormulaireActualite({
  actu,
  vientDEtreCreee,
}: {
  actu: Actualite | null;
  vientDEtreCreee: boolean;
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
        <Champ
          label="Résumé (facultatif)"
          name="resume"
          defaultValue={actu?.resume ?? ""}
          maxLength={400}
          aide="Une ou deux phrases, affichées dans la liste des actualités et sur l'accueil."
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ
            label="Date de l'événement (facultatif)"
            name="date_evenement"
            type="date"
            defaultValue={actu?.date_evenement ?? ""}
            aide="Laisse vide pour une simple actualité."
          />
          <Champ
            label="Lieu (facultatif)"
            name="lieu"
            defaultValue={actu?.lieu ?? ""}
            maxLength={200}
            placeholder="Amphi A, campus de Diamniadio"
          />
        </div>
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
