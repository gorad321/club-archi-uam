import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import { COLONNES_ACTUALITE, type Actualite } from "@/lib/vitrine";
import {
  CarteActualite,
  trierActualites,
} from "@/components/vitrine/CarteActualite";

export const metadata: Metadata = { title: "Actualités" };

export default function PageActualites() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-24 pt-16">
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
        Vie du club
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        Actualités et événements
      </h1>
      <Suspense
        fallback={<div className="mt-12 h-72 animate-pulse bg-neutral-100" />}
      >
        <Liste />
      </Suspense>
    </div>
  );
}

async function Liste() {
  await connection(); // dates « à venir » calculées à chaque visite
  const supabase = await createClient();
  const [{ data }, profil] = await Promise.all([
    supabase
      .from("actualites")
      .select(COLONNES_ACTUALITE)
      .eq("publie", true)
      .limit(200),
    getProfilCourant(),
  ]);
  const actus = trierActualites((data ?? []) as Actualite[]);

  return (
    <>
      {profil?.role === "admin" && (
        <Link
          href="/admin/vitrine/actualites/nouvelle"
          className="mt-6 inline-block text-sm underline underline-offset-4"
        >
          + Publier une actualité
        </Link>
      )}
      {actus.length ? (
        <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {actus.map((a) => (
            <li key={a.id}>
              <CarteActualite a={a} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-12 text-neutral-500">
          Aucune actualité pour le moment. Reviens bientôt !
        </p>
      )}
    </>
  );
}
