"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { inscription } from "@/app/actions/auth";
import { Bouton, Champ, ChampSelect, Message } from "@/components/ui";

const ANNEES = ["L1", "L2", "L3", "M1", "M2", "Autre"];

export function FormulaireInscription() {
  const [etat, action, enCours] = useActionState(inscription, undefined);
  const [email, setEmail] = useState("");
  const estUam = email.trim().toLowerCase().endsWith("@uam.edu.sn");
  const emailSaisi = email.includes("@") && email.split("@")[1]?.includes(".");

  return (
    <form action={action} className="space-y-5">
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}

      <Champ
        label="Nom complet"
        name="nom_complet"
        required
        autoComplete="name"
      />

      <Champ
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aide={
          !emailSaisi ? (
            "Avec ton adresse @uam.edu.sn, tu as l'accès membre complet."
          ) : estUam ? (
            <span className="text-emerald-700">
              Adresse UAM : accès membre complet (consulter, télécharger,
              proposer des travaux).
            </span>
          ) : (
            <span className="text-amber-700">
              Compte externe : tu pourras consulter les aperçus, mais pas
              télécharger ni proposer de travaux.
            </span>
          )
        }
      />

      <ChampSelect label="Année d'étude" name="annee_etude" defaultValue="">
        <option value="">— Choisir —</option>
        {ANNEES.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </ChampSelect>

      <Champ
        label="Mot de passe"
        name="mot_de_passe"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
        aide="Au moins 8 caractères."
      />
      <Champ
        label="Confirmer le mot de passe"
        name="confirmation"
        type="password"
        required
        minLength={8}
        autoComplete="new-password"
      />

      <Bouton type="submit" disabled={enCours}>
        {enCours ? "Création du compte…" : "Créer mon compte"}
      </Bouton>

      <p className="text-center text-sm text-neutral-600">
        Déjà inscrit ?{" "}
        <Link
          href="/connexion"
          className="font-medium text-neutral-900 underline underline-offset-4"
        >
          Se connecter
        </Link>
      </p>
    </form>
  );
}
