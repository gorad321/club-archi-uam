import type { Metadata } from "next";
import { Suspense } from "react";
import { exigerConnexion, LIBELLES_ROLE } from "@/lib/auth";
import { Message } from "@/components/ui";
import { FormulaireProfil } from "./FormulaireProfil";

export const metadata: Metadata = { title: "Mon compte" };

const DESCRIPTION_ROLE = {
  admin:
    "Tu gères la plateforme : validation des travaux, comptes, tags et vitrine.",
  membre:
    "Tu peux consulter et télécharger tous les travaux, et proposer les tiens.",
  externe:
    "Tu peux consulter les aperçus des travaux, mais pas les télécharger. L'accès membre est réservé aux adresses @uam.edu.sn.",
};

export default function PageCompte({ searchParams }: PageProps<"/compte">) {
  return (
    <Suspense>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/compte">["searchParams"];
}) {
  const profil = await exigerConnexion("/compte");
  const { mot_de_passe } = await searchParams;

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Mon compte</h1>

      {mot_de_passe === "modifie" && (
        <div className="mt-6">
          <Message type="succes">Ton mot de passe a été modifié.</Message>
        </div>
      )}

      <section className="mt-8 border border-neutral-200 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-[0.15em] text-neutral-500">
            Statut
          </span>
          <span className="bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white">
            {LIBELLES_ROLE[profil.role]}
          </span>
        </div>
        <p className="mt-3 text-sm text-neutral-600">
          {DESCRIPTION_ROLE[profil.role]}
        </p>
      </section>

      <section className="mt-10">
        <h2 className="mb-5 text-lg font-semibold">Mes informations</h2>
        <FormulaireProfil
          nom={profil.nom_complet}
          annee={profil.annee_etude}
          email={profil.email}
        />
      </section>
    </div>
  );
}
