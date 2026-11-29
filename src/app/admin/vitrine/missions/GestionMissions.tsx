"use client";

import { useActionState, useState } from "react";
import {
  deplacerMission,
  enregistrerMission,
  supprimerMission,
} from "@/app/actions/vitrine";
import { Bouton, Champ, Message } from "@/components/ui";
import { Icone } from "@/components/vitrine/Icone";
import {
  ICONES_MISSION,
  type IconeMission,
  type Mission,
} from "@/lib/vitrine";

export function FormulaireMission({
  mission,
  onTermine,
}: {
  mission?: Mission;
  onTermine?: () => void;
}) {
  const [etat, action, enCours] = useActionState(enregistrerMission, undefined);
  const [icone, setIcone] = useState<IconeMission>(
    mission?.icone ?? "personnes",
  );
  const [vu, setVu] = useState(etat);
  const [cle, setCle] = useState(0);
  if (etat !== vu) {
    setVu(etat);
    if (etat?.succes) {
      if (mission) onTermine?.();
      else setCle((c) => c + 1);
    }
  }

  return (
    <form key={cle} action={action} className="space-y-4">
      {mission && <input type="hidden" name="id" value={mission.id} />}
      <input type="hidden" name="icone" value={icone} />
      <Champ
        label="Titre"
        name="titre"
        defaultValue={mission?.titre}
        required
        maxLength={80}
        placeholder="Entraide & partage"
      />
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-neutral-800">
          Texte
        </span>
        <textarea
          name="texte"
          defaultValue={mission?.texte}
          maxLength={400}
          rows={3}
          className="w-full border border-neutral-300 px-3 py-2.5 text-[15px] outline-none focus:border-neutral-900"
        />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-neutral-800">
          Icône
        </legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ICONES_MISSION) as IconeMission[]).map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIcone(i)}
              aria-pressed={icone === i}
              title={ICONES_MISSION[i]}
              className={`flex h-11 w-11 items-center justify-center border transition ${
                icone === i
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-300 hover:border-neutral-900"
              }`}
            >
              <Icone nom={i} className="h-5 w-5" />
            </button>
          ))}
        </div>
      </fieldset>
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && !mission && (
        <Message type="succes">{etat.succes}</Message>
      )}
      <div className="flex max-w-sm gap-3">
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : mission ? "Enregistrer" : "Ajouter"}
        </Bouton>
        {mission && (
          <Bouton type="button" variante="contour" onClick={onTermine}>
            Annuler
          </Bouton>
        )}
      </div>
    </form>
  );
}

export function LigneMission({
  mission,
  premier,
  dernier,
}: {
  mission: Mission;
  premier: boolean;
  dernier: boolean;
}) {
  const [edition, setEdition] = useState(false);
  const [confirmer, setConfirmer] = useState(false);

  if (edition)
    return (
      <li className="py-5">
        <FormulaireMission
          mission={mission}
          onTermine={() => setEdition(false)}
        />
      </li>
    );

  return (
    <li className="flex flex-wrap items-center gap-4 py-3 text-sm">
      <Icone nom={mission.icone} className="h-6 w-6 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{mission.titre}</p>
        <p className="text-neutral-500">{mission.texte}</p>
      </div>
      <div className="flex items-center gap-1">
        {(["haut", "bas"] as const).map((sens) => (
          <form key={sens} action={deplacerMission}>
            <input type="hidden" name="id" value={mission.id} />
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
          <form action={supprimerMission} className="flex items-center gap-1">
            <input type="hidden" name="id" value={mission.id} />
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
