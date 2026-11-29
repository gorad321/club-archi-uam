import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getProfilCourant } from "@/lib/auth";
import { mesFavorisIds, travauxRecents } from "@/lib/galerie";
import { CarteTravail, GrilleTravaux } from "@/components/CarteTravail";
import { createClient } from "@/lib/supabase/server";
import { Markdown } from "@/components/Markdown";
import { COLONNES_ACTUALITE, type Actualite } from "@/lib/vitrine";
import {
  CarteActualite,
  trierActualites,
} from "@/components/vitrine/CarteActualite";

export default function Accueil() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-20 sm:pt-24">
        <Suspense fallback={<div className="h-[420px]" />}>
          <Bienvenue />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <Actualites />
      </Suspense>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="flex items-end justify-between border-t border-neutral-200 pt-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Derniers ajouts aux archives
          </h2>
          <Link
            href="/archives"
            className="text-sm underline underline-offset-4"
          >
            Toutes les archives →
          </Link>
        </div>
        <div className="mt-8">
          <Suspense
            fallback={<div className="h-72 animate-pulse bg-neutral-100" />}
          >
            <Recents />
          </Suspense>
        </div>
      </section>
    </>
  );
}

/** Texte de bienvenue (modifiable par les admins) et boutons d'entrée. */
async function Bienvenue() {
  await connection(); // texte modifiable à tout moment : lu à chaque visite
  const supabase = await createClient();
  const [{ data: page }, profil] = await Promise.all([
    supabase
      .from("pages_vitrine")
      .select("titre, contenu")
      .eq("slug", "accueil")
      .maybeSingle(),
    getProfilCourant(),
  ]);

  const bouton =
    "px-6 py-3 text-sm font-medium transition text-center";
  const plein = `${bouton} bg-neutral-900 text-white hover:bg-neutral-700`;
  const contour = `${bouton} border border-neutral-900 hover:bg-neutral-100`;

  return (
    <>
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
        Université Amadou-Mahtar-Mbow · De la L1 au Master
      </p>
      <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
        {(page?.titre as string | undefined) ??
          "Bienvenue dans les archives de la Communauté d'Architecture de l'UAM !"}
      </h1>
      {page?.contenu && (
        <div className="mt-8 max-w-2xl">
          <Markdown
            texte={page.contenu as string}
            className="contenu-accueil"
          />
        </div>
      )}
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/archives" className={plein}>
          Explorer les archives
        </Link>
        {profil?.role !== "externe" && (
          <Link
            href={
              profil
                ? "/travaux/nouveau"
                : "/connexion?suivant=/travaux/nouveau"
            }
            className={contour}
          >
            Proposer un travail
          </Link>
        )}
        {!profil && (
          <>
            <Link href="/inscription" className={contour}>
              Créer un compte
            </Link>
            <Link
              href="/connexion"
              className={`${bouton} underline underline-offset-4 hover:text-neutral-600`}
            >
              Se connecter
            </Link>
          </>
        )}
      </div>
      {profil?.role === "admin" && (
        <Link
          href="/admin/vitrine/pages/accueil"
          className="mt-6 inline-block text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
        >
          Modifier ce texte
        </Link>
      )}
    </>
  );
}

async function Recents() {
  const profil = await getProfilCourant();
  const [travaux, favoris] = await Promise.all([
    travauxRecents(6),
    mesFavorisIds(profil?.id ?? null),
  ]);
  if (travaux.length === 0) {
    return (
      <p className="text-neutral-500">
        Les premiers travaux validés apparaîtront ici.
      </p>
    );
  }
  return (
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
  );
}

async function Actualites() {
  await connection(); // dates « à venir » calculées à chaque visite
  const supabase = await createClient();
  const [{ data }, { data: albums }] = await Promise.all([
    supabase
      .from("actualites")
      .select(COLONNES_ACTUALITE)
      .eq("publie", true)
      .limit(60),
    supabase.from("albums").select("id").eq("publie", true).limit(500),
  ]);
  const actus = trierActualites((data ?? []) as Actualite[]).slice(0, 3);
  const albumsPublies = new Set((albums ?? []).map((a) => a.id as string));
  if (!actus.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-6 pb-20">
      <div className="flex items-end justify-between border-t border-neutral-200 pt-10">
        <h2 className="text-2xl font-semibold tracking-tight">
          Actualités de la communauté
        </h2>
        <Link
          href="/actualites"
          className="text-sm underline underline-offset-4"
        >
          Toutes les actualités →
        </Link>
      </div>
      <ul className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {actus.map((a) => (
          <li key={a.id}>
            <CarteActualite a={a} albumsPublies={albumsPublies} />
          </li>
        ))}
      </ul>
    </section>
  );
}
