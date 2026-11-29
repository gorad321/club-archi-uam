"use client";

import { useActionState, useState } from "react";
import {
  deplacerMembreBureau,
  enregistrerMembreBureau,
  supprimerMembreBureau,
} from "@/app/actions/vitrine";
import { Bouton, Champ, ChampSelect, Message } from "@/components/ui";
import { ChampImage } from "@/components/vitrine/ChampImage";
import {
  POLES,
  urlImageVitrine,
  type MembreBureau,
  type Pole,
} from "@/lib/vitrine";

export function FormulaireMembre({
  membre,
  onTermine,
  poleParDefaut = "direction",
}: {
  membre?: MembreBureau;
  onTermine?: () => void;
  poleParDefaut?: Pole;
}) {
  const [etat, action, enCours] = useActionState(
    enregistrerMembreBureau,
    undefined,
  );
  // Après un ajout réussi : formulaire vidé (nouvelle « clé » = champs remis à zéro)
  const [vu, setVu] = useState(etat);
  const [cle, setCle] = useState(0);
  if (etat !== vu) {
    setVu(etat);
    if (etat?.succes) {
      if (membre) onTermine?.();
      else setCle((c) => c + 1);
    }
  }

  return (
    <form key={cle} action={action} className="space-y-4">
      {membre && <input type="hidden" name="id" value={membre.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ
          label="Nom complet"
          name="nom"
          defaultValue={membre?.nom}
          required
          maxLength={120}
        />
        <Champ
          label="Poste"
          name="poste"
          defaultValue={membre?.poste}
          required
          maxLength={120}
          placeholder="Présidente, Trésorier…"
        />
        <ChampSelect
          label="Pôle"
          name="pole"
          defaultValue={membre?.pole ?? poleParDefaut}
          required
        >
          {(Object.keys(POLES) as Pole[]).map((p) => (
            <option key={p} value={p}>
              {POLES[p].nom}
            </option>
          ))}
        </ChampSelect>
        <Champ
          label="Promotion (facultatif)"
          name="promo"
          defaultValue={membre?.promo ?? ""}
          maxLength={60}
          placeholder="L3, M1…"
        />
      </div>
      <ChampImage
        nom="photo_cle"
        label="Photo"
        forme="portrait"
        cleInitiale={membre?.photo_cle ?? null}
        urlInitiale={urlImageVitrine(membre?.photo_cle ?? null, 400)}
      />
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && !membre && (
        <Message type="succes">{etat.succes}</Message>
      )}
      <div className="flex max-w-sm gap-3">
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : membre ? "Enregistrer" : "Ajouter"}
        </Bouton>
        {membre && (
          <Bouton type="button" variante="contour" onClick={onTermine}>
            Annuler
          </Bouton>
        )}
      </div>
    </form>
  );
}

export function LigneMembre({
  membre,
  premier,
  dernier,
}: {
  membre: MembreBureau;
  premier: boolean;
  dernier: boolean;
}) {
  const [edition, setEdition] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const photo = urlImageVitrine(membre.photo_cle, 400);

  if (edition)
    return (
      <li className="py-5">
        <FormulaireMembre membre={membre} onTermine={() => setEdition(false)} />
      </li>
    );

  return (
    <li className="flex flex-wrap items-center gap-4 py-3 text-sm">
      <div className="h-14 w-12 shrink-0 overflow-hidden bg-neutral-100">
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{membre.nom}</p>
        <p className="text-neutral-500">
          {membre.poste}
          {membre.promo && ` · ${membre.promo}`}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {(["haut", "bas"] as const).map((sens) => (
          <form key={sens} action={deplacerMembreBureau}>
            <input type="hidden" name="id" value={membre.id} />
            <input type="hidden" name="sens" value={sens} />
            <button
              type="submit"
              disabled={sens === "haut" ? premier : dernier}
              title={sens === "haut" ? "Monter" : "Descendre"}
              className="h-8 w-8 border border-neutral-300 hover:bg-neutral-100 disabled:opacity-30"
            >
              {sens === "haut" ? "↑" : "↓"}
            </button>
          </form>
        ))}
        <button
          type="button"
          onClick={() => setEdition(true)}
          className="ml-2 border border-neutral-300 px-3 py-1.5 hover:bg-neutral-100"
        >
          Modifier
        </button>
        {confirmer ? (
          <form
            action={supprimerMembreBureau}
            className="flex items-center gap-1"
          >
            <input type="hidden" name="id" value={membre.id} />
            <button
              type="submit"
              className="border border-red-700 bg-red-700 px-3 py-1.5 text-white hover:bg-red-800"
            >
              Confirmer
            </button>
            <button
              type="button"
              onClick={() => setConfirmer(false)}
              className="px-2 py-1.5 text-neutral-500 hover:text-neutral-900"
            >
              Annuler
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmer(true)}
            className="border border-neutral-300 px-3 py-1.5 text-red-700 hover:bg-red-50"
          >
            Retirer
          </button>
        )}
      </div>
    </li>
  );
}
