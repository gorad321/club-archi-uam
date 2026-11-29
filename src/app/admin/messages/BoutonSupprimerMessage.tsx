"use client";

import { useState } from "react";
import { supprimerMessage } from "@/app/actions/contact";

export function BoutonSupprimerMessage({ id }: { id: string }) {
  const [confirmer, setConfirmer] = useState(false);
  return confirmer ? (
    <form action={supprimerMessage} className="ml-auto flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <span className="text-neutral-600">Supprimer définitivement ?</span>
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
      className="ml-auto text-red-700 underline underline-offset-4"
    >
      Supprimer
    </button>
  );
}
