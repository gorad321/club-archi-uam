"use client";

import { useActionState } from "react";
import { envoyerMessageContact } from "@/app/actions/contact";
import { Bouton, Champ, Message } from "@/components/ui";

export function FormulaireContact({
  nomParDefaut,
  emailParDefaut,
}: {
  nomParDefaut: string;
  emailParDefaut: string;
}) {
  const [etat, action, enCours] = useActionState(
    envoyerMessageContact,
    undefined,
  );

  if (etat?.succes)
    return (
      <div className="border border-neutral-200 p-6">
        <Message type="succes">{etat.succes}</Message>
      </div>
    );

  return (
    <form action={action} className="space-y-5">
      {/* Champ piège pour les robots : invisible pour les humains */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Site web
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Champ
          label="Nom et prénom"
          name="nom"
          required
          maxLength={120}
          autoComplete="name"
          defaultValue={nomParDefaut}
        />
        <Champ
          label="Adresse e-mail"
          name="email"
          type="email"
          required
          maxLength={200}
          autoComplete="email"
          defaultValue={emailParDefaut}
        />
      </div>
      <Champ label="Objet du message" name="objet" required maxLength={200} />
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-neutral-800">
          Votre message
        </span>
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={7}
          className="w-full border border-neutral-300 px-3 py-2.5 text-[15px] outline-none focus:border-neutral-900"
        />
      </label>
      {etat?.erreur && <Message type="erreur">{etat.erreur}</Message>}
      <div className="max-w-xs">
        <Bouton type="submit" disabled={enCours}>
          {enCours ? "Envoi…" : "Envoyer mon message"}
        </Bouton>
      </div>
    </form>
  );
}
