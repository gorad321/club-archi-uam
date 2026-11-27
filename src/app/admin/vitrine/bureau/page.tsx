import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { MembreBureau } from "@/lib/vitrine";
import { FormulaireMembre, LigneMembre } from "./GestionBureau";

export const metadata: Metadata = { title: "Bureau du club" };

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
    .select("id, nom, poste, promo, photo_cle, ordre")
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
          Bureau du club
        </h1>
        <Link href="/le-club" className="text-sm underline underline-offset-4">
          Voir sur la page Le club
        </Link>
      </div>
      <p className="mt-2 text-sm text-neutral-600">
        Les membres apparaissent dans cet ordre sur la page publique. La photo
        est facultative.
      </p>

      {membres.length > 0 && (
        <ul className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200">
          {membres.map((m, i) => (
            <LigneMembre
              key={m.id}
              membre={m}
              premier={i === 0}
              dernier={i === membres.length - 1}
            />
          ))}
        </ul>
      )}

      <section className="mt-10 border border-neutral-200 p-5">
        <h2 className="font-medium">Ajouter un membre</h2>
        <div className="mt-4">
          <FormulaireMembre />
        </div>
      </section>
    </div>
  );
}
