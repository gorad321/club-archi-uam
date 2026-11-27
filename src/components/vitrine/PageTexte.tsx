import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import { Markdown } from "@/components/Markdown";
import type { SlugPage } from "@/lib/vitrine";

/** Page de la vitrine dont le texte est modifiable par les admins. */
export async function PageTexte({
  slug,
  surTitre,
  apres,
}: {
  slug: SlugPage;
  surTitre?: string;
  apres?: ReactNode;
}) {
  await connection(); // contenu modifiable à tout moment : lu à chaque visite
  const supabase = await createClient();
  const [{ data }, profil] = await Promise.all([
    supabase
      .from("pages_vitrine")
      .select("titre, contenu")
      .eq("slug", slug)
      .maybeSingle(),
    getProfilCourant(),
  ]);
  if (!data) notFound();

  return (
    <article className="mx-auto w-full max-w-6xl px-6 pb-24 pt-16">
      <header className="max-w-3xl">
        {surTitre && (
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
            {surTitre}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {data.titre as string}
          </h1>
          {profil?.role === "admin" && (
            <Link
              href={`/admin/vitrine/pages/${slug}`}
              className="text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
            >
              Modifier cette page
            </Link>
          )}
        </div>
      </header>
      <div className="mt-10 max-w-3xl">
        <Markdown texte={data.contenu as string} />
      </div>
      {apres}
    </article>
  );
}

export function ChargementPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-16">
      <div className="h-12 w-64 animate-pulse bg-neutral-100" />
      <div className="mt-10 h-64 max-w-3xl animate-pulse bg-neutral-100" />
    </div>
  );
}
