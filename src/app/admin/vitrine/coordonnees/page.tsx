import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Coordonnees } from "@/lib/vitrine";
import { FormulaireCoordonnees } from "./FormulaireCoordonnees";

export const metadata: Metadata = { title: "Coordonnées" };

export default function PageCoordonnees() {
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
    .from("coordonnees")
    .select("telephone, email, localisation")
    .maybeSingle();

  return (
    <div className="max-w-xl">
      <Link
        href="/admin/vitrine"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Vitrine
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Coordonnées</h1>
        <Link href="/contact" className="text-sm underline underline-offset-4">
          Voir la page Contact
        </Link>
      </div>
      <p className="mt-2 text-sm text-neutral-600">
        Affichées dans « Nos coordonnées » sur la page Contact. Un champ vide
        n&apos;apparaît pas.
      </p>
      <div className="mt-6">
        <FormulaireCoordonnees
          c={
            (data as Coordonnees | null) ?? {
              telephone: null,
              email: null,
              localisation: null,
            }
          }
        />
      </div>
    </div>
  );
}
