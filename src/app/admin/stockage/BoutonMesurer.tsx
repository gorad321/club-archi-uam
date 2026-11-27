"use client";

import { useActionState } from "react";
import { mesurerMaintenant } from "@/app/actions/stockage";
import { Message } from "@/components/ui";

export function BoutonMesurer() {
  const [etat, action, enCours] = useActionState(mesurerMaintenant, undefined);
  return (
    <form action={action} className="space-y-3">
      <button
        type="submit"
        disabled={enCours}
        className="border border-neutral-900 px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50"
      >
        {enCours ? "Mesure en cours…" : "Mesurer maintenant"}
      </button>
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && <Message type="succes">{etat.succes}</Message>}
    </form>
  );
}
