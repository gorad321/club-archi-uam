import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COLONNES_ACTUALITE, type Actualite } from "@/lib/vitrine";
import { FormulaireActualite } from "./FormulaireActualite";

export const metadata: Metadata = { title: "Actualité" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageActualiteAdmin(
  props: PageProps<"/admin/vitrine/actualites/[id]">,
) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-neutral-100" />}>
      <Contenu {...props} />
    </Suspense>
  );
}

async function Contenu({
  params,
  searchParams,
}: PageProps<"/admin/vitrine/actualites/[id]">) {
  await exigerAdmin();
  const { id } = await params;
  const { cree } = await searchParams;
  let actu: Actualite | null = null;
  const supabase = await createClient();
  const { data: albums } = await supabase
    .from("albums")
    .select("id, titre, publie")
    .order("created_at", { ascending: false })
    .limit(200);
  if (id !== "nouvelle") {
    if (!UUID.test(id)) notFound();
    const { data } = await supabase
      .from("actualites")
      .select(COLONNES_ACTUALITE)
      .eq("id", id)
      .maybeSingle();
    if (!data) notFound();
    actu = data as Actualite;
  }

  return (
    <div className="max-w-4xl">
      <Link
        href="/admin/vitrine"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Vitrine
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {actu ? "Modifier l'actualité" : "Nouvelle actualité"}
        </h1>
        {actu?.publie && (
          <Link
            href={`/actualites/${actu.id}`}
            className="text-sm underline underline-offset-4"
          >
            Voir la page publique
          </Link>
        )}
      </div>
      <div className="mt-6">
        <FormulaireActualite
          actu={actu}
          vientDEtreCreee={cree === "1"}
          albums={(albums ?? []) as { id: string; titre: string; publie: boolean }[]}
        />
      </div>
    </div>
  );
}
