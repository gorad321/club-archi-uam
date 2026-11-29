import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  COLONNES_BUREAU,
  POLES,
  type MembreBureau,
  type Pole,
} from "@/lib/vitrine";
import { FormulaireMembre, LigneMembre } from "./GestionBureau";

export const metadata: Metadata = { title: "Bureau exécutif" };

export default function PageBureau() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  await exigerAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("bureau")
    .select(COLONNES_BUREAU)
    .order("ordre")
    .order("created_at");
  const membres = (data ?? []) as MembreBureau[];

  return (
    <div className="max-w-3xl">
      <Link
        href="/admin/vitrine"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Vitrine
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          Bureau exécutif
        </h1>
        <Link href="/le-club" className="text-sm underline underline-offset-4">
          Voir sur la page Le club
        </Link>
      </div>
      <p className="mt-2 text-sm text-neutral-600">
        Les membres sont rangés par pôle, dans cet ordre, sur la page Le club.
        La photo est facultative.
      </p>

      {(Object.keys(POLES) as Pole[]).map((pole) => {
        const liste = membres.filter((m) => m.pole === pole);
        return (
          <section key={pole} className="mt-8">
            <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
              {POLES[pole].nom}{" "}
              <span className="font-normal normal-case tracking-normal">
                · {liste.length} personne{liste.length > 1 ? "s" : ""}
              </span>
            </h2>
            {liste.length > 0 ? (
              <ul className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
                {liste.map((m, i) => (
                  <LigneMembre
                    key={m.id}
                    membre={m}
                    premier={i === 0}
                    dernier={i === liste.length - 1}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-neutral-500">
                Personne dans ce pôle pour l&apos;instant.
              </p>
            )}
          </section>
        );
      })}

      <section className="mt-10 border border-neutral-200 p-5">
        <h2 className="font-medium">Ajouter un membre</h2>
        <div className="mt-4">
          <FormulaireMembre />
        </div>
      </section>
    </div>
  );
}
