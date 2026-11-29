"use client";

import { useActionState } from "react";
import { modifierCoordonnees } from "@/app/actions/vitrine";
import { Bouton, Champ, Message } from "@/components/ui";
import type { Coordonnees } from "@/lib/vitrine";

export function FormulaireCoordonnees({ c }: { c: Coordonnees }) {
  const [etat, action, enCours] = useActionState(modifierCoordonnees, undefined);
  return (
    <form action={action} className="space-y-5">
      <Champ
        label="Téléphone"
        name="telephone"
        type="tel"
        defaultValue={c.telephone ?? ""}
        maxLength={40}
        placeholder="77 123 45 67"
        aide="Laisse vide pour ne pas l'afficher."
      />
      <Champ
        label="E-mail"
        name="email"
        type="email"
        defaultValue={c.email ?? ""}
        maxLength={200}
        placeholder="communaute.archi.uam@gmail.com"
        aide="Laisse vide pour ne pas l'afficher."
      />
      <Champ
        label="Localisation"
        name="localisation"
        defaultValue={c.localisation ?? ""}
        maxLength={200}
      />
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && <Message type="succes">{etat.succes}</Message>}
      <div className="max-w-xs">
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Bouton>
      </div>
    </form>
  );
}
