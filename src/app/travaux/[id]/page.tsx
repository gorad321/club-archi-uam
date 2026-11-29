import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CATEGORIES_TRAVAIL, type CategorieTravail } from "@/lib/archives";
import { notFound, redirect } from "next/navigation";
import { getProfilCourant } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  formaterTaille,
  LIBELLES_TYPE,
  type TypeFichier,
} from "@/lib/fichiers";
import { peutVisionner } from "@/lib/visionneuse";
import { mesFavorisIds } from "@/lib/galerie";
import { BoutonFavori } from "@/components/BoutonFavori";
import { TelechargerTout } from "./TelechargerTout";
import { BoutonRestaurerTravail } from "@/components/BoutonsCorbeille";

export const metadata: Metadata = { title: "Travail" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Fichier = {
  id: string;
  nom: string;
  cle_b2: string;
  extension: string;
  type: TypeFichier;
  taille: number;
  apercu_pour: string | null;
  ordre: number;
};

type Travail = {
  id: string;
  titre: string;
  description: string | null;
  logiciel: string;
  annee_etude: string;
  categorie: CategorieTravail;
  matiere: string | null;
  annee_universitaire: string | null;
  coauteurs: string[];
  auteur_nom: string;
  auteur_id: string;
  statut: "en_attente" | "valide" | "refuse" | "corbeille";
  motif_refus: string | null;
  valide_le: string | null;
  created_at: string;
  updated_at: string;
  couverture_id: string | null;
  fichiers: Fichier[];
  travail_tags: { tags: { id: string; nom: string } | null }[];
};

export default function PageTravail({ params }: PageProps<"/travaux/[id]">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <Suspense
        fallback={
          <div className="aspect-[16/9] animate-pulse bg-neutral-100" />
        }
      >
        <Contenu params={params} />
      </Suspense>
    </div>
  );
}

async function Contenu({
  params,
}: {
  params: PageProps<"/travaux/[id]">["params"];
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const profil = await getProfilCourant();
  if (!profil)
    redirect(`/connexion?suivant=${encodeURIComponent(`/travaux/${id}`)}`);

  const supabase = await createClient();
  const { data } = await supabase
    .from("travaux")
    .select(
      "id, titre, description, logiciel, annee_etude, categorie, matiere, annee_universitaire, coauteurs, auteur_nom, auteur_id, statut, motif_refus, valide_le, created_at, updated_at, couverture_id, fichiers!fichiers_travail_id_fkey(id, nom, cle_b2, extension, type, taille, apercu_pour, ordre), travail_tags(tags(id, nom))",
    )
    .eq("id", id)
    .is("fichiers.supprime_le", null)
    .maybeSingle();

  const t = data as unknown as Travail | null;
  if (!t) notFound(); // inexistant, ou pas visible pour cette personne

  const peutTelecharger = profil.role === "membre" || profil.role === "admin";
  const peutGerer =
    (t.auteur_id === profil.id && profil.role !== "externe") ||
    profil.role === "admin";
  const favoris = await mesFavorisIds(profil.id);
  const fichiers = [...t.fichiers].sort((a, b) => a.ordre - b.ordre);
  const tags = t.travail_tags
    .map((x) => x.tags)
    .filter((x): x is { id: string; nom: string } => !!x);

  // Liens vers /api/fichiers : droits revérifiés et accès noté dans le journal à chaque clic.
  // « Ouvrir » mène à la visionneuse du site (images, PDF, 3D, DXF, cartes).
  // Externes : seulement les aperçus (PDF, images), jamais les fichiers sources.
  const liens = new Map<string, { ouvrir?: string; telecharger?: string }>(
    fichiers.map((f) => [
      f.id,
      {
        ouvrir: peutVisionner(f.extension, peutTelecharger)
          ? `/travaux/${t.id}/voir/${f.id}`
          : undefined,
        telecharger: peutTelecharger
          ? `/api/fichiers/${f.id}?mode=attachment`
          : undefined,
      },
    ]),
  );

  const sources = fichiers.filter((f) => !f.apercu_pour);
  const apercusDe = (fid: string) =>
    fichiers.filter((f) => f.apercu_pour === fid);
  const date = new Date(t.valide_le ?? t.created_at).toLocaleDateString(
    "fr-FR",
    { year: "numeric", month: "long", day: "numeric" },
  );

  const STATUT_BANDEAU: Record<string, string> = {
    en_attente:
      "Ce travail est en attente de validation : seuls toi et les admins le voient.",
    refuse: `Ce travail a été refusé${t.motif_refus ? ` : ${t.motif_refus}` : "."}`,
    corbeille: "Ce travail est dans la corbeille.",
  };

  return (
    <article>
      <Link
        href="/archives"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Archives
      </Link>

      {t.statut !== "valide" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>{STATUT_BANDEAU[t.statut]}</p>
          {t.statut === "corbeille" && peutGerer && (
            <BoutonRestaurerTravail travailId={t.id} />
          )}
        </div>
      )}

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="bg-neutral-100">
          {t.couverture_id && (
            <Link
              href={`/travaux/${t.id}/voir/${t.couverture_id}`}
              title="Agrandir"
              className="block h-full cursor-zoom-in"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/vignettes/${t.id}?l=1600&v=${encodeURIComponent(t.updated_at)}`}
                alt={`Couverture : ${t.titre}`}
                className="h-full max-h-[70vh] w-full object-contain"
              />
            </Link>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <Link
              href={`/archives?categorie=${t.categorie}`}
              className="text-xs uppercase tracking-[0.15em] text-neutral-500 hover:text-neutral-900"
            >
              {CATEGORIES_TRAVAIL[t.categorie]?.label ?? "Projet"}
            </Link>
            <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight">
              {t.titre}
            </h1>
            <p className="mt-3 text-neutral-600">
              {t.auteur_nom}
              {t.coauteurs.length > 0 && <> avec {t.coauteurs.join(", ")}</>}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-4 border-y border-neutral-200 py-4 text-sm">
            <div>
              <dt className="text-neutral-500">Niveau</dt>
              <dd className="mt-0.5 font-medium">{t.annee_etude}</dd>
            </div>
            {t.annee_universitaire && (
              <div>
                <dt className="text-neutral-500">Année universitaire</dt>
                <dd className="mt-0.5 font-medium">{t.annee_universitaire}</dd>
              </div>
            )}
            {t.matiere && (
              <div>
                <dt className="text-neutral-500">Matière</dt>
                <dd className="mt-0.5 font-medium">{t.matiere}</dd>
              </div>
            )}
            {t.logiciel && (
              <div>
                <dt className="text-neutral-500">Logiciel(s)</dt>
                <dd className="mt-0.5 font-medium">{t.logiciel}</dd>
              </div>
            )}
            <div>
              <dt className="text-neutral-500">
                {t.statut === "valide" ? "Publié le" : "Proposé le"}
              </dt>
              <dd className="mt-0.5 font-medium">{date}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Fichiers</dt>
              <dd className="mt-0.5 font-medium">
                {fichiers.length} ·{" "}
                {formaterTaille(fichiers.reduce((s, f) => s + f.taille, 0))}
              </dd>
            </div>
          </dl>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/archives?tag=${tag.id}`}
                  className="bg-neutral-100 px-2.5 py-1 text-xs hover:bg-neutral-200"
                >
                  # {tag.nom}
                </Link>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {peutGerer && t.statut !== "corbeille" && (
              <Link
                href={`/travaux/${t.id}/modifier`}
                className="inline-flex items-center border border-neutral-900 px-4 py-2.5 text-sm font-medium hover:bg-neutral-100"
              >
                Modifier
              </Link>
            )}
            {t.statut === "valide" && (
              <BoutonFavori
                travailId={t.id}
                favori={favoris.has(t.id)}
                variante="bouton"
              />
            )}
            {peutTelecharger && (
              <TelechargerTout
                titre={t.titre}
                fichiers={fichiers
                  .filter((f) => liens.get(f.id)?.telecharger)
                  .map((f) => ({
                    nom: f.nom,
                    url: liens.get(f.id)!.telecharger!,
                    taille: f.taille,
                  }))}
              />
            )}
          </div>

          {!peutTelecharger && (
            <p className="text-sm text-neutral-500">
              Compte externe : tu peux consulter les aperçus (PDF, images). Le
              téléchargement des fichiers sources est réservé aux membres UAM.
            </p>
          )}
        </div>
      </div>

      {t.description && (
        <section className="mt-12 max-w-3xl">
          <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            Description
          </h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-neutral-800">
            {t.description}
          </p>
        </section>
      )}

      <section className="mt-12">
        <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
          Fichiers
        </h2>
        <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
          {sources.map((f) => (
            <li key={f.id} className="py-4">
              <LigneFichier
                f={f}
                liens={liens.get(f.id) ?? {}}
                estCouverture={f.id === t.couverture_id}
              />
              {apercusDe(f.id).map((a) => (
                <div
                  key={a.id}
                  className="mt-3 border-l-2 border-neutral-200 pl-4"
                >
                  <LigneFichier f={a} liens={liens.get(a.id) ?? {}} estApercu />
                </div>
              ))}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function LigneFichier({
  f,
  liens,
  estApercu,
  estCouverture,
}: {
  f: Fichier;
  liens: { ouvrir?: string; telecharger?: string };
  estApercu?: boolean;
  estCouverture?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <div className="min-w-0">
        <p className="truncate font-medium">{f.nom}</p>
        <p className="text-neutral-500">
          {estApercu ? "Aperçu" : LIBELLES_TYPE[f.type]} ·{" "}
          {f.extension.toUpperCase()} · {formaterTaille(f.taille)}
          {estCouverture && " · couverture"}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        {liens.ouvrir && (
          <Link href={liens.ouvrir} className="underline underline-offset-4">
            Ouvrir
          </Link>
        )}
        {liens.telecharger ? (
          <a
            href={liens.telecharger}
            className="border border-neutral-900 px-3 py-1.5 hover:bg-neutral-100"
          >
            Télécharger
          </a>
        ) : (
          !liens.ouvrir && (
            <span className="text-xs text-neutral-400">
              Réservé aux membres UAM
            </span>
          )
        )}
      </div>
    </div>
  );
}
