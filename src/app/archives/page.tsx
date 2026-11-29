import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getProfilCourant } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  chercherTravaux,
  lireFiltres,
  LOGICIELS_FILTRE,
  mesFavorisIds,
  PAR_PAGE,
  type FiltresGalerie,
} from "@/lib/galerie";
import { ANNEES_ETUDE_LISTE, LIBELLES_TYPE } from "@/lib/fichiers";
import { CarteTravail, GrilleTravaux } from "@/components/CarteTravail";
import { CATEGORIES_TRAVAIL, type CategorieTravail } from "@/lib/archives";

export const metadata: Metadata = { title: "Archives" };

export default function PageArchives({ searchParams }: PageProps<"/archives">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14">
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
        De la Licence 1 au Master
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        Archives
      </h1>
      <div className="mt-4 max-w-3xl space-y-2 text-neutral-600">
        <p>
          Découvrez les réalisations et les ressources pédagogiques des
          étudiants en architecture de l&apos;Université Amadou-Mahtar-Mbow, de
          la Licence 1 au Master.
        </p>
        <p>
          Chaque projet raconte une réflexion, une démarche et une vision de
          l&apos;architecture.
        </p>
      </div>
      <Suspense
        fallback={<div className="mt-10 h-96 animate-pulse bg-neutral-100" />}
      >
        <Contenu searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function lienAvec(
  f: FiltresGalerie,
  modif: Partial<Record<keyof FiltresGalerie, string | number | null>>,
) {
  const p = new URLSearchParams();
  const fusion = { ...f, page: 1, ...modif } as Record<
    string,
    string | number | null
  >;
  for (const [k, v] of Object.entries(fusion)) {
    if (v === null || v === "" || (k === "page" && v === 1)) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return `/archives${s ? `?${s}` : ""}`;
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/archives">["searchParams"];
}) {
  const profil = await getProfilCourant();
  const f = lireFiltres(await searchParams);
  const supabase = await createClient();

  const [{ travaux, total }, { data: tags }, favoris] = await Promise.all([
    chercherTravaux(f),
    supabase.from("tags").select("id, nom").order("nom"),
    mesFavorisIds(profil?.id ?? null),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const filtresActifs = !!(
    f.q ||
    f.categorie ||
    f.type ||
    f.annee ||
    f.logiciel ||
    f.tag
  );

  const puce = (actif: boolean) =>
    `whitespace-nowrap border px-3 py-1.5 text-sm transition ${
      actif
        ? "border-neutral-900 bg-neutral-900 text-white"
        : "border-neutral-300 hover:border-neutral-900"
    }`;

  return (
    <div className="mt-8">
      {/* Recherche + filtres (formulaire GET : fonctionne même sans JavaScript) */}
      {/* Catégories : projets, cours, exposés… */}
      <div className="-mt-2 mb-6 flex gap-6 overflow-x-auto border-b border-neutral-200 text-sm">
        {[null, ...(Object.keys(CATEGORIES_TRAVAIL) as CategorieTravail[])].map(
          (c) => (
            <Link
              key={c ?? "tout"}
              href={lienAvec(f, { categorie: c })}
              className={`-mb-px whitespace-nowrap border-b-2 py-3 transition ${
                f.categorie === c
                  ? "border-neutral-900 font-medium text-neutral-900"
                  : "border-transparent text-neutral-500 hover:text-neutral-900"
              }`}
            >
              {c ? CATEGORIES_TRAVAIL[c].pluriel : "Tout"}
            </Link>
          ),
        )}
      </div>

      <form action="/archives" className="flex flex-wrap gap-2">
        {f.categorie && (
          <input type="hidden" name="categorie" value={f.categorie} />
        )}
        {f.type && <input type="hidden" name="type" value={f.type} />}
        {f.tag && <input type="hidden" name="tag" value={f.tag} />}
        <input
          name="q"
          defaultValue={f.q}
          placeholder="Rechercher un titre, une matière ou un tag…"
          className="min-w-64 flex-1 border border-neutral-300 px-4 py-2.5 outline-none focus:border-neutral-900"
        />
        <select
          name="annee"
          defaultValue={f.annee ?? ""}
          className="border border-neutral-300 bg-white px-3 py-2.5"
        >
          <option value="">Tous les niveaux</option>
          {ANNEES_ETUDE_LISTE.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          name="logiciel"
          defaultValue={f.logiciel ?? ""}
          className="border border-neutral-300 bg-white px-3 py-2.5"
        >
          <option value="">Tous les logiciels</option>
          {LOGICIELS_FILTRE.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-700"
        >
          Filtrer
        </button>
      </form>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        <Link href={lienAvec(f, { type: null })} className={puce(!f.type)}>
          Tous les types
        </Link>
        {Object.entries(LIBELLES_TYPE).map(([cle, libelle]) => (
          <Link
            key={cle}
            href={lienAvec(f, { type: f.type === cle ? null : cle })}
            className={puce(f.type === cle)}
          >
            {libelle}
          </Link>
        ))}
      </div>

      {(tags ?? []).length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {(tags ?? []).map((t) => (
            <Link
              key={t.id}
              href={lienAvec(f, { tag: f.tag === t.id ? null : t.id })}
              className={`whitespace-nowrap px-2.5 py-1 text-xs transition ${
                f.tag === t.id
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              # {t.nom}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between text-sm text-neutral-500">
        <p>
          {total} élément{total > 1 ? "s" : ""}
          {filtresActifs && " correspondant aux filtres"}
        </p>
        {filtresActifs && (
          <Link
            href="/archives"
            className="underline underline-offset-4 hover:text-neutral-900"
          >
            Effacer les filtres
          </Link>
        )}
      </div>

      {!profil && (
        <p className="mt-4 border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          Les aperçus sont floutés pour les visiteurs.{" "}
          <Link
            href="/connexion?suivant=/archives"
            className="font-medium underline underline-offset-4"
          >
            Connecte-toi
          </Link>{" "}
          ou{" "}
          <Link
            href="/inscription"
            className="font-medium underline underline-offset-4"
          >
            crée un compte
          </Link>{" "}
          pour consulter les archives.
        </p>
      )}

      <div className="mt-8">
        {travaux.length === 0 ? (
          <p className="border border-dashed border-neutral-300 p-12 text-center text-neutral-600">
            {filtresActifs
              ? "Aucun élément ne correspond à ces filtres."
              : "Les archives sont encore vides."}
          </p>
        ) : (
          <GrilleTravaux>
            {travaux.map((t) => (
              <CarteTravail
                key={t.id}
                t={t}
                connecte={!!profil}
                favori={profil ? favoris.has(t.id) : undefined}
              />
            ))}
          </GrilleTravaux>
        )}
      </div>

      {pages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-4 text-sm">
          {f.page > 1 ? (
            <Link
              href={lienAvec(f, { page: f.page - 1 })}
              className="border border-neutral-300 px-4 py-2 hover:border-neutral-900"
            >
              ← Précédent
            </Link>
          ) : (
            <span className="px-4 py-2 text-neutral-300">← Précédent</span>
          )}
          <span className="text-neutral-500">
            Page {f.page} sur {pages}
          </span>
          {f.page < pages ? (
            <Link
              href={lienAvec(f, { page: f.page + 1 })}
              className="border border-neutral-300 px-4 py-2 hover:border-neutral-900"
            >
              Suivant →
            </Link>
          ) : (
            <span className="px-4 py-2 text-neutral-300">Suivant →</span>
          )}
        </nav>
      )}
    </div>
  );
}
