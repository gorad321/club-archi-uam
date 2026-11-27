"use client";

import { useActionState } from "react";
import { nettoyerMaintenant } from "@/app/actions/admin";

export function BoutonNettoyage() {
  const [etat, action, enCours] = useActionState(nettoyerMaintenant, undefined);
  return (
    <form action={action} className="space-y-2">
      <button
        type="submit"
        disabled={enCours}
        className="border border-neutral-900 px-4 py-2.5 text-sm font-medium hover:bg-neutral-100 disabled:opacity-50"
      >
        {enCours ? "Nettoyage en cours…" : "Lancer le nettoyage maintenant"}
      </button>
      {etat?.succes && (
        <p className="text-sm text-emerald-700">{etat.succes}</p>
      )}
      {etat?.erreur && <p className="text-sm text-red-700">{etat.erreur}</p>}
    </form>
  );
}
