import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerConnexion } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COLONNES_CARTE, versCarte, type LigneBrute } from "@/lib/galerie";
import { CarteTravail, GrilleTravaux } from "@/components/CarteTravail";

export const metadata: Metadata = { title: "Mes favoris" };

export default function PageFavoris() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14">
      <h1 className="text-3xl font-semibold tracking-tight">Mes favoris</h1>
      <p className="mt-2 text-neutral-600">
        Les travaux que tu as gardés pour les retrouver facilement.
      </p>
      <Suspense
        fallback={<div className="mt-10 h-64 animate-pulse bg-neutral-100" />}
      >
        <Contenu />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  const profil = await exigerConnexion("/favoris");
  const supabase = await createClient();
  const { data } = await supabase
    .from("favoris")
    .select(`created_at, travaux(${COLONNES_CARTE}, statut)`)
    .eq("profil_id", profil.id)
    .order("created_at", { ascending: false });

  const travaux = (data ?? [])
    .map(
      (x) => x.travaux as unknown as (LigneBrute & { statut: string }) | null,
    )
    .filter(
      (t): t is LigneBrute & { statut: string } => !!t && t.statut === "valide",
    )
    .map(versCarte);

  if (travaux.length === 0) {
    return (
      <div className="mt-10 border border-dashed border-neutral-300 p-12 text-center text-neutral-600">
        Aucun favori pour l&apos;instant. Clique sur le cœur d&apos;un travail
        dans les{" "}
        <Link href="/archives" className="underline underline-offset-4">
          archives
        </Link>{" "}
        pour le retrouver ici.
      </div>
    );
  }

  return (
    <div className="mt-10">
      <GrilleTravaux>
        {travaux.map((t) => (
          <CarteTravail key={t.id} t={t} connecte favori />
        ))}
      </GrilleTravaux>
    </div>
  );
}
