import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Mission } from "@/lib/vitrine";
import { FormulaireMission, LigneMission } from "./GestionMissions";

export const metadata: Metadata = { title: "Missions et engagements" };

export default function PageMissions() {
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
    .from("missions")
    .select("id, titre, texte, icone, ordre")
    .order("ordre")
    .order("created_at");
  const missions = (data ?? []) as Mission[];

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
          Missions et engagements
        </h1>
        <Link
          href="/le-club#missions"
          className="text-sm underline underline-offset-4"
        >
          Voir sur la page Le club
        </Link>
      </div>
      <p className="mt-2 text-sm text-neutral-600">
        Les cartes de la section 03 de la page Le club, dans cet ordre.
      </p>

      {missions.length > 0 && (
        <ul className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200">
          {missions.map((m, i) => (
            <LigneMission
              key={m.id}
              mission={m}
              premier={i === 0}
              dernier={i === missions.length - 1}
            />
          ))}
        </ul>
      )}

      <section className="mt-10 border border-neutral-200 p-5">
        <h2 className="font-medium">Ajouter une mission</h2>
        <div className="mt-4">
          <FormulaireMission />
        </div>
      </section>
    </div>
  );
}
