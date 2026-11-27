"use client";

import { useActionState } from "react";
import { reinitialiserMotDePasse } from "@/app/actions/auth";
import { Bouton, CarteFormulaire, Champ, Message } from "@/components/ui";

export default function PageReinitialiser() {
  const [etat, action, enCours] = useActionState(
    reinitialiserMotDePasse,
    undefined,
  );

  return (
    <CarteFormulaire titre="Nouveau mot de passe">
      <form action={action} className="space-y-5">
        {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
        <Champ
          label="Nouveau mot de passe"
          name="mot_de_passe"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          aide="Au moins 8 caractères."
        />
        <Champ
          label="Confirmer"
          name="confirmation"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </Bouton>
      </form>
    </CarteFormulaire>
  );
}
