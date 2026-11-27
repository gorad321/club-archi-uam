import type { Metadata } from "next";
import { Suspense } from "react";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FormulaireNouveauTag, LigneTag } from "./GestionTags";

export const metadata: Metadata = { title: "Tags" };

export default function PageTags() {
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
    .from("tags")
    .select("id, nom, travail_tags(count)")
    .order("nom");
  const tags = (data ?? []).map((t) => ({
    id: t.id as string,
    nom: t.nom as string,
    nb: (t.travail_tags as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Tags</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Les membres choisissent dans cette liste quand ils proposent un travail.
        Un tag renommé est mis à jour partout.
      </p>
      <div className="mt-6">
        <FormulaireNouveauTag />
      </div>
      <ul className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
        {tags.map((t) => (
          <LigneTag key={t.id} tag={t} />
        ))}
      </ul>
    </div>
  );
}
