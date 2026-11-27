"use client";

import { useActionState } from "react";
import Link from "next/link";
import { connexion } from "@/app/actions/auth";
import { Bouton, Champ, Message } from "@/components/ui";

export function FormulaireConnexion({ suivant }: { suivant: string }) {
  const [etat, action, enCours] = useActionState(connexion, undefined);

  return (
    <form action={action} className="space-y-5">
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      <input type="hidden" name="suivant" value={suivant} />
      <Champ
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
      />
      <Champ
        label="Mot de passe"
        name="mot_de_passe"
        type="password"
        required
        autoComplete="current-password"
      />
      <div className="text-right">
        <Link
          href="/mot-de-passe-oublie"
          className="text-sm text-neutral-600 underline underline-offset-4"
        >
          Mot de passe oublié ?
        </Link>
      </div>
      <Bouton type="submit" disabled={enCours}>
        {enCours ? "Connexion…" : "Se connecter"}
      </Bouton>
      <p className="text-center text-sm text-neutral-600">
        Pas encore de compte ?{" "}
        <Link
          href="/inscription"
          className="font-medium text-neutral-900 underline underline-offset-4"
        >
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
