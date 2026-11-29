"use client";

import { useActionState } from "react";
import { renvoyerConfirmation } from "@/app/actions/auth";
import { Bouton, Champ, Message } from "@/components/ui";

export function RenvoyerLien({ email }: { email: string | null }) {
  const [etat, action, enCours] = useActionState(
    renvoyerConfirmation,
    undefined,
  );
  return (
    <form action={action} className="space-y-3 border-t border-neutral-200 pt-5">
      <p className="text-sm font-medium text-neutral-900">
        Renvoyer le lien de confirmation
      </p>
      <Champ
        label="Adresse email"
        name="email"
        type="email"
        required
        defaultValue={email ?? ""}
      />
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && <Message type="succes">{etat.succes}</Message>}
      <Bouton type="submit" variante="contour" disabled={enCours}>
        {enCours ? "Envoi…" : "Renvoyer le lien"}
      </Bouton>
    </form>
  );
}
