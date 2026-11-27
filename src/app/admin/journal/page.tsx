import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, type LigneJournal } from "@/lib/journal";
import { ListeJournal } from "@/components/ListeJournal";

export const metadata: Metadata = { title: "Journal d'activité" };

const PAR_PAGE = 100;

export default function PageJournal({
  searchParams,
}: PageProps<"/admin/journal">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/admin/journal">["searchParams"];
}) {
  await exigerAdmin();
  const sp = await searchParams;
  const cat = CATEGORIES.find((c) => c.cle === sp.categorie) ?? CATEGORIES[0];
  const page = Math.max(1, Number(sp.page) || 1);

  const supabase = await createClient();
  let q = supabase
    .from("journal")
    .select(
      "id, cree_le, acteur_nom, action, travail_id, travail_titre, details",
      { count: "exact" },
    )
    .order("cree_le", { ascending: false })
    .range((page - 1) * PAR_PAGE, page * PAR_PAGE - 1);
  if (cat.actions.length) q = q.in("action", cat.actions);
  const { data, count } = await q;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAR_PAGE));
  const lien = (p: number) =>
    `/admin/journal?${new URLSearchParams({ ...(cat.cle ? { categorie: cat.cle } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Journal d&apos;activité
      </h1>
      <p className="mt-2 text-sm text-neutral-600">
        Tout ce qui se passe sur le site est noté automatiquement par la base de
        données : propositions, validations, modifications, suppressions,
        téléchargements, comptes.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Link
            key={c.cle}
            href={
              c.cle ? `/admin/journal?categorie=${c.cle}` : "/admin/journal"
            }
            className={`border px-3 py-1.5 text-sm ${
              c.cle === cat.cle
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300 hover:border-neutral-900"
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      <p className="mt-6 text-sm text-neutral-500">{count ?? 0} événement(s)</p>
      <div className="mt-3">
        <ListeJournal lignes={(data ?? []) as LigneJournal[]} />
      </div>

      {pages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4 text-sm">
          {page > 1 && (
            <Link
              href={lien(page - 1)}
              className="border border-neutral-300 px-4 py-2"
            >
              ← Plus récents
            </Link>
          )}
          <span className="text-neutral-500">
            Page {page} sur {pages}
          </span>
          {page < pages && (
            <Link
              href={lien(page + 1)}
              className="border border-neutral-300 px-4 py-2"
            >
              Plus anciens →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
