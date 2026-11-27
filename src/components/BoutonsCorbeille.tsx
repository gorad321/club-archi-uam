"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { restaurerTravail } from "@/app/actions/gestion";

export function BoutonRestaurerTravail({
  travailId,
  style,
}: {
  travailId: string;
  style?: string;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            const r = await restaurerTravail(travailId);
            if (r.ok) router.refresh();
            else setErreur(r.erreur);
          })
        }
        className={
          style ??
          "border border-neutral-900 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100 disabled:opacity-50"
        }
      >
        {enCours ? "Restauration…" : "Restaurer"}
      </button>
      {erreur && <span className="text-xs text-red-700">{erreur}</span>}
    </span>
  );
}
