"use client";

import { useActionState } from "react";
import Link from "next/link";
import { demanderReinitialisation } from "@/app/actions/auth";
import { Bouton, CarteFormulaire, Champ, Message } from "@/components/ui";

export default function PageMotDePasseOublie() {
  const [etat, action, enCours] = useActionState(
    demanderReinitialisation,
    undefined,
  );

  return (
    <CarteFormulaire
      titre="Mot de passe oublié"
      sousTitre="Indique ton email, on t'envoie un lien pour en choisir un nouveau."
    >
      <form action={action} className="space-y-5">
        {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
        {etat?.succes && <Message type="succes">{etat.succes}</Message>}
        <Champ
          label="Email"
          name="email"
          type="email"
          required
          autoComplete="email"
        />
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Envoi…" : "Envoyer le lien"}
        </Bouton>
        <p className="text-center text-sm">
          <Link
            href="/connexion"
            className="text-neutral-600 underline underline-offset-4"
          >
            Retour à la connexion
          </Link>
        </p>
      </form>
    </CarteFormulaire>
  );
}
