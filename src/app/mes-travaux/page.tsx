import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerConnexion } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Message } from "@/components/ui";
import { BoutonRestaurerTravail } from "@/components/BoutonsCorbeille";

function joursRestants(supprimeLe: string) {
  const fin = new Date(supprimeLe).getTime() + 10 * 86_400_000;
  return Math.max(0, Math.ceil((fin - Date.now()) / 86_400_000));
}

export const metadata: Metadata = { title: "Mes travaux" };

const STATUTS = {
  en_attente: {
    libelle: "En attente de validation",
    style: "border-amber-300 bg-amber-50 text-amber-800",
  },
  valide: {
    libelle: "Validé · visible",
    style: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  refuse: { libelle: "Refusé", style: "border-red-300 bg-red-50 text-red-800" },
  corbeille: {
    libelle: "Dans la corbeille",
    style: "border-neutral-300 bg-neutral-50 text-neutral-600",
  },
} as const;

type Ligne = {
  id: string;
  titre: string;
  statut: keyof typeof STATUTS;
  motif_refus: string | null;
  supprime_le: string | null;
  updated_at: string;
  created_at: string;
  couverture: { cle_b2: string } | null;
  fichiers: { count: number }[];
};

export default function PageMesTravaux({
  searchParams,
}: PageProps<"/mes-travaux">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Mes travaux</h1>
          <p className="mt-2 text-neutral-600">
            Les travaux que tu as proposés et leur statut.
          </p>
        </div>
        <Link
          href="/travaux/nouveau"
          className="bg-neutral-900 px-5 py-3 text-sm font-medium text-white hover:bg-neutral-700"
        >
          + Proposer un travail
        </Link>
      </div>
      <Suspense
        fallback={<div className="mt-10 h-64 animate-pulse bg-neutral-100" />}
      >
        <Contenu searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/mes-travaux">["searchParams"];
}) {
  const profil = await exigerConnexion("/mes-travaux");
  const { nouveau, corbeille } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("travaux")
    .select(
      "id, titre, statut, motif_refus, supprime_le, created_at, updated_at, couverture:fichiers!travaux_couverture_fk(cle_b2), fichiers!fichiers_travail_id_fkey(count)",
    )
    .eq("auteur_id", profil.id)
    .order("created_at", { ascending: false });

  const travaux = (data ?? []) as unknown as Ligne[];

  return (
    <div className="mt-10 space-y-6">
      {nouveau && (
        <Message type="succes">
          Ton travail a bien été envoyé. Il apparaîtra dans les archives dès
          qu&apos;un admin l&apos;aura validé.
        </Message>
      )}

      {corbeille && (
        <Message type="info">
          Le travail est dans la corbeille. Tu peux le restaurer pendant 10
          jours.
        </Message>
      )}

      {travaux.length === 0 ? (
        <div className="border border-dashed border-neutral-300 p-10 text-center text-neutral-600">
          Tu n&apos;as encore proposé aucun travail.
        </div>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {travaux.map((t) => {
            const s = STATUTS[t.statut];
            return (
              <li key={t.id} className="border border-neutral-200">
                <Link
                  href={`/travaux/${t.id}`}
                  className="block aspect-[4/3] bg-neutral-100"
                >
                  {t.couverture && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/vignettes/${t.id}?l=480&v=${encodeURIComponent(t.updated_at)}`}
                      alt=""
                      className={`h-full w-full object-cover ${t.statut === "corbeille" ? "opacity-40 grayscale" : ""}`}
                      loading="lazy"
                    />
                  )}
                </Link>
                <div className="space-y-2 p-4">
                  <span
                    className={`inline-block border px-2 py-0.5 text-xs font-medium ${s.style}`}
                  >
                    {s.libelle}
                  </span>
                  <p className="font-medium leading-snug">{t.titre}</p>
                  <p className="text-sm text-neutral-500">
                    {t.fichiers?.[0]?.count ?? 0} fichier(s) ·{" "}
                    {new Date(t.created_at).toLocaleDateString("fr-FR")}
                  </p>
                  {t.statut === "refuse" && t.motif_refus && (
                    <p className="text-sm text-red-700">
                      Motif : {t.motif_refus}
                    </p>
                  )}
                  {t.statut === "corbeille" ? (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <BoutonRestaurerTravail travailId={t.id} />
                      {t.supprime_le && (
                        <span className="text-xs text-neutral-500">
                          Suppression définitive dans{" "}
                          {joursRestants(t.supprime_le)} jour(s)
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex gap-4 pt-1 text-sm">
                      <Link
                        href={`/travaux/${t.id}`}
                        className="underline underline-offset-4"
                      >
                        Voir
                      </Link>
                      <Link
                        href={`/travaux/${t.id}/modifier`}
                        className="underline underline-offset-4"
                      >
                        Modifier
                      </Link>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
