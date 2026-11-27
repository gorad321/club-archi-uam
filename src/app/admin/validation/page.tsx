import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  formaterTaille,
  FORMATS_APERCU,
  LIBELLES_TYPE,
  type TypeFichier,
} from "@/lib/fichiers";
import { ActionsTravail } from "./ActionsTravail";

export const metadata: Metadata = { title: "Validation des travaux" };

type Statut = "en_attente" | "valide" | "refuse" | "corbeille";
const ONGLETS: { statut: Statut; label: string }[] = [
  { statut: "en_attente", label: "En attente" },
  { statut: "valide", label: "Validés" },
  { statut: "refuse", label: "Refusés" },
  { statut: "corbeille", label: "Corbeille" },
];

type Fichier = {
  id: string;
  nom: string;
  cle_b2: string;
  extension: string;
  type: TypeFichier;
  taille: number;
  apercu_pour: string | null;
};

type Travail = {
  id: string;
  titre: string;
  description: string | null;
  logiciel: string;
  annee_etude: string;
  coauteurs: string[];
  auteur_nom: string;
  statut: Statut;
  motif_refus: string | null;
  created_at: string;
  valide_le: string | null;
  couverture_id: string | null;
  fichiers: Fichier[];
  travail_tags: { tags: { nom: string } | null }[];
};

export default function PageValidation({
  searchParams,
}: PageProps<"/admin/validation">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/admin/validation">["searchParams"];
}) {
  await exigerAdmin();
  const sp = await searchParams;
  const statut: Statut = ONGLETS.some((o) => o.statut === sp.statut)
    ? (sp.statut as Statut)
    : "en_attente";

  const supabase = await createClient();
  const { data } = await supabase
    .from("travaux")
    .select(
      "id, titre, description, logiciel, annee_etude, coauteurs, auteur_nom, statut, motif_refus, created_at, valide_le, couverture_id, fichiers!fichiers_travail_id_fkey(id, nom, cle_b2, extension, type, taille, apercu_pour), travail_tags(tags(nom))",
    )
    .eq("statut", statut)
    .is("fichiers.supprime_le", null)
    .order("created_at", { ascending: statut === "en_attente" })
    .limit(50);

  const travaux = (data ?? []) as unknown as Travail[];

  // Liens via /api/fichiers (droits revérifiés, accès noté dans le journal)
  const liens = new Map<string, string>(
    travaux.flatMap((t) =>
      t.fichiers.map((f) => [
        f.id,
        `/api/fichiers/${f.id}?mode=${FORMATS_APERCU.has(f.extension) ? "inline" : "attachment"}`,
      ]),
    ),
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {ONGLETS.map((o) => (
          <Link
            key={o.statut}
            href={
              o.statut === "en_attente"
                ? "/admin/validation"
                : `/admin/validation?statut=${o.statut}`
            }
            className={`border px-4 py-2 text-sm ${
              o.statut === statut
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300 hover:border-neutral-900"
            }`}
          >
            {o.label}
          </Link>
        ))}
      </div>

      {travaux.length === 0 ? (
        <p className="mt-10 border border-dashed border-neutral-300 p-10 text-center text-neutral-600">
          {statut === "en_attente"
            ? "Aucun travail en attente. Tout est à jour ✓"
            : "Aucun travail dans cette catégorie."}
        </p>
      ) : (
        <ul className="mt-8 space-y-8">
          {travaux.map((t) => {
            const couverture = t.fichiers.find((f) => f.id === t.couverture_id);
            const parId = new Map(t.fichiers.map((f) => [f.id, f]));
            const tags = t.travail_tags.map((x) => x.tags?.nom).filter(Boolean);
            return (
              <li
                key={t.id}
                className="grid gap-6 border border-neutral-200 p-5 md:grid-cols-[280px_1fr]"
              >
                <a
                  href={couverture ? liens.get(couverture.id) : undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="block aspect-[4/3] bg-neutral-100"
                >
                  {couverture && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/vignettes/${t.id}?l=480&v=${t.fichiers.length}`}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </a>

                <div className="min-w-0 space-y-4">
                  <div>
                    <h2 className="text-xl font-semibold leading-snug">
                      {t.titre}
                    </h2>
                    <p className="mt-1 text-sm text-neutral-600">
                      {t.auteur_nom}
                      {t.coauteurs.length > 0 &&
                        ` avec ${t.coauteurs.join(", ")}`}{" "}
                      · {t.annee_etude} · {t.logiciel} · proposé le{" "}
                      {new Date(t.created_at).toLocaleDateString("fr-FR")}
                    </p>
                    {tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tags.map((n) => (
                          <span
                            key={n}
                            className="border border-neutral-300 px-2 py-0.5 text-xs"
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {t.description && (
                    <p className="whitespace-pre-line text-sm text-neutral-700">
                      {t.description}
                    </p>
                  )}

                  {t.statut === "refuse" && t.motif_refus && (
                    <p className="border-l-2 border-red-700 pl-3 text-sm text-red-800">
                      Motif du refus : {t.motif_refus}
                    </p>
                  )}

                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-neutral-500">
                      Fichiers ({t.fichiers.length})
                    </p>
                    <ul className="divide-y divide-neutral-100 border-y border-neutral-100 text-sm">
                      {t.fichiers.map((f) => {
                        const source = f.apercu_pour
                          ? parId.get(f.apercu_pour)
                          : null;
                        return (
                          <li
                            key={f.id}
                            className="flex items-center justify-between gap-3 py-2"
                          >
                            <span className="min-w-0 truncate">
                              {f.nom}{" "}
                              <span className="text-neutral-500">
                                · {LIBELLES_TYPE[f.type]} ·{" "}
                                {formaterTaille(f.taille)}
                                {source && ` · aperçu de ${source.nom}`}
                                {f.id === t.couverture_id && " · couverture"}
                              </span>
                            </span>
                            <a
                              href={liens.get(f.id)}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 underline underline-offset-4"
                            >
                              {FORMATS_APERCU.has(f.extension)
                                ? "Ouvrir"
                                : "Télécharger"}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <ActionsTravail id={t.id} statut={t.statut} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
