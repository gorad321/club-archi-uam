import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  estAVenir,
  formaterDateEvenement,
  PAGES_VITRINE,
  type SlugPage,
} from "@/lib/vitrine";

export const metadata: Metadata = { title: "Vitrine" };

export default function PageAdminVitrine() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu />
    </Suspense>
  );
}

const dateCourte = (d: string) =>
  new Date(d).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

async function Contenu() {
  await exigerAdmin();
  const supabase = await createClient();
  const [
    { data: pages },
    { count: nbBureau },
    { data: actus },
    { count: nbMissions },
    { count: nbAlbums },
  ] = await Promise.all([
      supabase.from("pages_vitrine").select("slug, titre, maj_le"),
      supabase.from("bureau").select("*", { count: "exact", head: true }),
      supabase
        .from("actualites")
        .select("id, titre, publie, date_evenement, updated_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("missions").select("*", { count: "exact", head: true }),
      supabase.from("albums").select("*", { count: "exact", head: true }),
    ]);

  return (
    <div className="max-w-4xl space-y-12">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vitrine</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Les pages publiques de la communauté, visibles par tout le monde,
          même sans compte. Chaque modification est notée dans le journal.
        </p>
      </div>

      <section>
        <div className="flex items-end justify-between">
          <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            Actualités et événements
          </h2>
          <Link
            href="/admin/vitrine/actualites/nouvelle"
            className="bg-neutral-900 px-4 py-2 text-sm text-white hover:bg-neutral-700"
          >
            Nouvelle actualité
          </Link>
        </div>
        {actus?.length ? (
          <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
            {actus.map((a) => (
              <li key={a.id as string}>
                <Link
                  href={`/admin/vitrine/actualites/${a.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm hover:bg-neutral-50"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{a.titre as string}</span>
                    {a.date_evenement && (
                      <span className="ml-2 text-neutral-500">
                        · {formaterDateEvenement(a.date_evenement as string)}
                        {estAVenir(a.date_evenement as string) && " (à venir)"}
                      </span>
                    )}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-xs ${
                      a.publie
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {a.publie ? "Publiée" : "Brouillon"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-neutral-500">
            Aucune actualité pour l&apos;instant.
          </p>
        )}
      </section>

      <section>
        <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
          Pages
        </h2>
        <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
          {(Object.keys(PAGES_VITRINE) as SlugPage[]).map((slug) => {
            const p = pages?.find((x) => x.slug === slug);
            return (
              <li
                key={slug}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <span>
                  <span className="font-medium">
                    {(p?.titre as string) ?? PAGES_VITRINE[slug].label}
                  </span>
                  {p && (
                    <span className="ml-2 text-neutral-500">
                      · modifiée le {dateCourte(p.maj_le as string)}
                    </span>
                  )}
                </span>
                <span className="flex gap-4">
                  <Link
                    href={PAGES_VITRINE[slug].chemin}
                    className="text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
                  >
                    Voir
                  </Link>
                  <Link
                    href={`/admin/vitrine/pages/${slug}`}
                    className="underline underline-offset-4"
                  >
                    Modifier
                  </Link>
                </span>
              </li>
            );
          })}
          {[
            {
              nom: "Bureau exécutif",
              detail: `${nbBureau ?? 0} personne${(nbBureau ?? 0) > 1 ? "s" : ""}, par pôle, sur la page Le club`,
              href: "/admin/vitrine/bureau",
            },
            {
              nom: "Missions et engagements",
              detail: `${nbMissions ?? 0} carte${(nbMissions ?? 0) > 1 ? "s" : ""} sur la page Le club`,
              href: "/admin/vitrine/missions",
            },
            {
              nom: "Albums photos",
              detail: `${nbAlbums ?? 0} album${(nbAlbums ?? 0) > 1 ? "s" : ""}, en bas de la page Actualités`,
              href: "/admin/vitrine/albums",
            },
            {
              nom: "Coordonnées",
              detail: "téléphone, e-mail et lieu, sur la page Contact",
              href: "/admin/vitrine/coordonnees",
            },
          ].map((l) => (
            <li
              key={l.href}
              className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
            >
              <span>
                <span className="font-medium">{l.nom}</span>
                <span className="ml-2 text-neutral-500">· {l.detail}</span>
              </span>
              <Link href={l.href} className="underline underline-offset-4">
                Gérer
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
