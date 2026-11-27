import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getProfilCourant } from "@/lib/auth";
import { mesFavorisIds, travauxRecents } from "@/lib/galerie";
import { CarteTravail, GrilleTravaux } from "@/components/CarteTravail";
import { createClient } from "@/lib/supabase/server";
import { COLONNES_ACTUALITE, type Actualite } from "@/lib/vitrine";
import {
  CarteActualite,
  trierActualites,
} from "@/components/vitrine/CarteActualite";

export default function Accueil() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-24">
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
          Université Amadou Mahtar Mbow
        </p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          Les travaux de la filière architecture, réunis au même endroit.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-neutral-600">
          Plans, maquettes 3D, cartes et rendus : stockés, classés et faciles à
          retrouver.
        </p>
        <Suspense fallback={<div className="mt-10 h-12" />}>
          <Boutons />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <Actualites />
      </Suspense>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="flex items-end justify-between border-t border-neutral-200 pt-10">
          <h2 className="text-2xl font-semibold tracking-tight">
            Travaux récents
          </h2>
          <Link
            href="/galerie"
            className="text-sm underline underline-offset-4"
          >
            Toute la galerie →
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

async function Boutons() {
  const profil = await getProfilCourant();
  return (
    <div className="mt-10 flex flex-wrap gap-3">
      <Link
        href="/galerie"
        className="bg-neutral-900 px-6 py-3 text-sm font-medium text-white hover:bg-neutral-700"
      >
        Explorer la galerie
      </Link>
      {profil ? (
        profil.role !== "externe" && (
          <Link
            href="/travaux/nouveau"
            className="border border-neutral-900 px-6 py-3 text-sm font-medium hover:bg-neutral-100"
          >
            Proposer un travail
          </Link>
        )
      ) : (
        <Link
          href="/inscription"
          className="border border-neutral-900 px-6 py-3 text-sm font-medium hover:bg-neutral-100"
        >
          Créer un compte
        </Link>
      )}
    </div>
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
  const { data } = await supabase
    .from("actualites")
    .select(COLONNES_ACTUALITE)
    .eq("publie", true)
    .limit(60);
  const actus = trierActualites((data ?? []) as Actualite[]).slice(0, 3);
  if (!actus.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-6 pb-20">
      <div className="flex items-end justify-between border-t border-neutral-200 pt-10">
        <h2 className="text-2xl font-semibold tracking-tight">
          Actualités du club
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
            <CarteActualite a={a} />
          </li>
        ))}
      </ul>
    </section>
  );
}
