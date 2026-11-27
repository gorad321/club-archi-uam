"use client";

import { useActionState } from "react";
import { modifierProfil } from "@/app/actions/auth";
import { Bouton, Champ, ChampSelect, Message } from "@/components/ui";

const ANNEES = ["L1", "L2", "L3", "M1", "M2", "Autre"];

export function FormulaireProfil({
  nom,
  annee,
  email,
}: {
  nom: string;
  annee: string | null;
  email: string;
}) {
  const [etat, action, enCours] = useActionState(modifierProfil, undefined);

  return (
    <form action={action} className="space-y-5">
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      {etat?.succes && <Message type="succes">{etat.succes}</Message>}
      <Champ label="Email" value={email} disabled readOnly />
      <Champ
        label="Nom complet"
        name="nom_complet"
        defaultValue={nom}
        required
      />
      <ChampSelect
        label="Année d'étude"
        name="annee_etude"
        defaultValue={annee ?? ""}
      >
        <option value="">— Non précisée —</option>
        {ANNEES.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </ChampSelect>
      <Bouton type="submit" disabled={enCours} className="sm:w-auto">
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </Bouton>
    </form>
  );
}
