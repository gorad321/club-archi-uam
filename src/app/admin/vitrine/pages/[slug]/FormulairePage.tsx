"use client";

import { useActionState } from "react";
import { modifierPage } from "@/app/actions/vitrine";
import { Bouton, Champ, Message } from "@/components/ui";
import { EditeurTexte } from "@/components/vitrine/EditeurTexte";

export function FormulairePage({
  slug,
  titre,
  contenu,
}: {
  slug: string;
  titre: string;
  contenu: string;
}) {
  const [etat, action, enCours] = useActionState(modifierPage, undefined);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="slug" value={slug} />
      <Champ
        label="Titre"
        name="titre"
        defaultValue={titre}
        required
        maxLength={120}
      />
      <EditeurTexte
        nom="contenu"
        label="Texte de la page"
        valeurInitiale={contenu}
        lignes={22}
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
