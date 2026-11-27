"use client";

import { useActionState, useState } from "react";
import { creerTag, renommerTag, supprimerTag } from "@/app/actions/admin";

type Tag = { id: string; nom: string; nb: number };

export function FormulaireNouveauTag() {
  const [etat, action, enCours] = useActionState(creerTag, undefined);
  return (
    <form action={action} className="flex flex-wrap items-start gap-2">
      <div>
        <input
          name="nom"
          required
          minLength={2}
          maxLength={40}
          placeholder="Nouveau tag, ex. : Architecture vernaculaire"
          className="w-80 border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-900"
        />
        {etat?.erreur && (
          <p className="mt-1 text-xs text-red-700">{etat.erreur}</p>
        )}
        {etat?.succes && (
          <p className="mt-1 text-xs text-emerald-700">{etat.succes}</p>
        )}
      </div>
      <button
        type="submit"
        disabled={enCours}
        className="bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        Ajouter
      </button>
    </form>
  );
}

export function LigneTag({ tag }: { tag: Tag }) {
  const [modif, setModif] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [etat, action, enCours] = useActionState(renommerTag, undefined);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      {modif ? (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={tag.id} />
          <input
            name="nom"
            defaultValue={tag.nom}
            required
            minLength={2}
            maxLength={40}
            autoFocus
            className="w-64 border border-neutral-300 px-2 py-1.5 text-sm outline-none focus:border-neutral-900"
          />
          <button
            type="submit"
            disabled={enCours}
            className="bg-neutral-900 px-3 py-1.5 text-xs text-white"
          >
            Enregistrer
          </button>
          <button
            type="button"
            onClick={() => setModif(false)}
            className="text-xs text-neutral-500"
          >
            Annuler
          </button>
          {etat?.erreur && (
            <span className="text-xs text-red-700">{etat.erreur}</span>
          )}
        </form>
      ) : (
        <p>
          <span className="font-medium">{tag.nom}</span>{" "}
          <span className="text-sm text-neutral-500">
            · {tag.nb} travail(aux)
          </span>
        </p>
      )}

      {!modif && (
        <div className="flex items-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => setModif(true)}
            className="text-neutral-600 hover:text-neutral-900"
          >
            Renommer
          </button>
          {confirmer ? (
            <form action={supprimerTag} className="flex items-center gap-2">
              <input type="hidden" name="id" value={tag.id} />
              <span className="text-xs text-neutral-600">
                {tag.nb > 0 ? `Retirer de ${tag.nb} travail(aux) ?` : "Sûr ?"}
              </span>
              <button
                type="submit"
                className="bg-red-700 px-2.5 py-1 text-xs text-white"
              >
                Supprimer
              </button>
              <button
                type="button"
                onClick={() => setConfirmer(false)}
                className="text-xs text-neutral-500"
              >
                Non
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmer(true)}
              className="text-red-700 hover:underline"
            >
              Supprimer
            </button>
          )}
        </div>
      )}
    </li>
  );
}
