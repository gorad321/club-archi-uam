"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { BoutonRestaurerTravail } from "@/components/BoutonsCorbeille";
import {
  refuserTravail,
  remettreEnAttente,
  validerTravail,
} from "@/app/actions/admin";

function BoutonEnvoi({
  children,
  style,
}: {
  children: React.ReactNode;
  style: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 ${style}`}
    >
      {pending ? "…" : children}
    </button>
  );
}

export function ActionsTravail({
  id,
  statut,
}: {
  id: string;
  statut: "en_attente" | "valide" | "refuse" | "corbeille";
}) {
  const [refusOuvert, setRefusOuvert] = useState(false);
  const [etat, action] = useActionState(refuserTravail, undefined);

  if (statut === "corbeille") {
    return (
      <div className="flex items-center gap-3 text-sm text-neutral-600">
        <BoutonRestaurerTravail travailId={id} />
        <span>
          Supprimé définitivement 10 jours après sa mise à la corbeille.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {statut !== "valide" && (
          <form action={validerTravail}>
            <input type="hidden" name="id" value={id} />
            <BoutonEnvoi style="bg-emerald-700 text-white hover:bg-emerald-800">
              Valider
            </BoutonEnvoi>
          </form>
        )}
        {statut !== "refuse" && (
          <button
            type="button"
            onClick={() => setRefusOuvert((o) => !o)}
            className="border border-red-700 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Refuser
          </button>
        )}
        {statut !== "en_attente" && (
          <form action={remettreEnAttente}>
            <input type="hidden" name="id" value={id} />
            <BoutonEnvoi style="border border-neutral-400 text-neutral-700 hover:bg-neutral-100">
              Remettre en attente
            </BoutonEnvoi>
          </form>
        )}
      </div>

      {refusOuvert && statut !== "refuse" && (
        <form
          action={action}
          className="space-y-2 border border-red-200 bg-red-50/50 p-4"
        >
          <input type="hidden" name="id" value={id} />
          <label className="block text-sm font-medium text-neutral-800">
            Motif du refus{" "}
            <span className="font-normal text-neutral-500">
              (l&apos;auteur le verra)
            </span>
          </label>
          <textarea
            name="motif"
            required
            minLength={5}
            maxLength={500}
            rows={3}
            placeholder="Ex. : Il manque le plan de masse, et la couverture est floue."
            className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900"
          />
          {etat?.erreur && (
            <p className="text-sm text-red-700">{etat.erreur}</p>
          )}
          <div className="flex gap-2">
            <BoutonEnvoi style="bg-red-700 text-white hover:bg-red-800">
              Confirmer le refus
            </BoutonEnvoi>
            <button
              type="button"
              onClick={() => setRefusOuvert(false)}
              className="px-3 text-sm text-neutral-600"
            >
              Annuler
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
