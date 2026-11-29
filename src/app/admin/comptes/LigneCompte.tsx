"use client";

import { useActionState } from "react";
import { changerRole, changerStatutCompte } from "@/app/actions/admin";

type Compte = {
  id: string;
  email: string;
  nom_complet: string;
  annee_etude: string | null;
  role: "admin" | "membre" | "externe";
  statut: "actif" | "bloque";
  created_at: string;
};

export function LigneCompte({
  compte,
  estMoi,
}: {
  compte: Compte;
  estMoi: boolean;
}) {
  const [etatRole, actionRole, enCoursRole] = useActionState(
    changerRole,
    undefined,
  );
  const [etatStatut, actionStatut, enCoursStatut] = useActionState(
    changerStatutCompte,
    undefined,
  );
  const erreur = etatRole?.erreur ?? etatStatut?.erreur;
  const bloque = compte.statut === "bloque";

  return (
    <tr
      className={`border-b border-neutral-100 align-top ${bloque ? "bg-red-50/40" : ""}`}
    >
      <td className="py-3 pr-4">
        <p className="font-medium">
          {compte.nom_complet || "Sans nom"}{" "}
          {estMoi && (
            <span className="text-xs font-normal text-neutral-500">(toi)</span>
          )}
        </p>
        <p className="text-neutral-500">{compte.email}</p>
        {erreur && <p className="mt-1 text-xs text-red-700">{erreur}</p>}
      </td>
      <td className="py-3 pr-4 text-neutral-600">
        {compte.annee_etude ?? "Non précisée"}
      </td>
      <td className="py-3 pr-4">
        <form action={actionRole}>
          <input type="hidden" name="id" value={compte.id} />
          <select
            name="role"
            defaultValue={compte.role}
            disabled={estMoi || enCoursRole}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
            className="border border-neutral-300 bg-white px-2 py-1.5 disabled:bg-neutral-100"
            aria-label={`Rôle de ${compte.email}`}
          >
            <option value="admin">Admin</option>
            <option value="membre">Membre</option>
            <option value="externe">Externe</option>
          </select>
        </form>
      </td>
      <td className="py-3 pr-4">
        <form action={actionStatut}>
          <input type="hidden" name="id" value={compte.id} />
          <input
            type="hidden"
            name="statut"
            value={bloque ? "actif" : "bloque"}
          />
          <button
            type="submit"
            disabled={estMoi || enCoursStatut}
            className={`px-2.5 py-1.5 text-xs disabled:opacity-40 ${
              bloque
                ? "border border-emerald-700 text-emerald-800 hover:bg-emerald-50"
                : "border border-red-700 text-red-700 hover:bg-red-50"
            }`}
          >
            {bloque ? "Débloquer" : "Bloquer"}
          </button>
        </form>
      </td>
      <td className="py-3 text-neutral-500">
        {new Date(compte.created_at).toLocaleDateString("fr-FR")}
      </td>
    </tr>
  );
}
