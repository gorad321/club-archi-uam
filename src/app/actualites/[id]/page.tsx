import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import { Markdown } from "@/components/Markdown";
import {
  COLONNES_ACTUALITE,
  estAVenir,
  formaterDateEvenement,
  urlImageVitrine,
  type Actualite,
} from "@/lib/vitrine";

export const metadata: Metadata = { title: "Actualité" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageActualite({
  params,
}: PageProps<"/actualites/[id]">) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-24 pt-12">
      <Suspense
        fallback={<div className="h-96 animate-pulse bg-neutral-100" />}
      >
        <Contenu params={params} />
      </Suspense>
    </div>
  );
}

async function Contenu({
  params,
}: {
  params: PageProps<"/actualites/[id]">["params"];
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await connection(); // dates « à venir » calculées à chaque visite
  const supabase = await createClient();
  const [{ data }, profil] = await Promise.all([
    supabase
      .from("actualites")
      .select(COLONNES_ACTUALITE)
      .eq("id", id)
      .maybeSingle(),
    getProfilCourant(),
  ]);
  const a = data as Actualite | null;
  if (!a) notFound(); // inexistante, ou brouillon pour un non-admin

  const image = urlImageVitrine(a.image_cle, 1600);
  return (
    <article>
      <Link
        href="/actualites"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Actualités
      </Link>
      {!a.publie && (
        <p className="mt-4 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Brouillon : seuls les admins voient cette page.
        </p>
      )}
      <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight">
        {a.titre}
      </h1>
      {(a.date_evenement || a.lieu) && (
        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 border-y border-neutral-200 py-4 text-sm">
          {a.date_evenement && (
            <div>
              <dt className="text-neutral-500">Date</dt>
              <dd className="mt-0.5 font-medium first-letter:uppercase">
                {formaterDateEvenement(a.date_evenement)}
                {estAVenir(a.date_evenement) && (
                  <span className="ml-2 bg-neutral-900 px-1.5 py-0.5 text-xs font-normal text-white">
                    À venir
                  </span>
                )}
              </dd>
            </div>
          )}
          {a.lieu && (
            <div>
              <dt className="text-neutral-500">Lieu</dt>
              <dd className="mt-0.5 font-medium">{a.lieu}</dd>
            </div>
          )}
        </dl>
      )}
      {a.resume && (
        <p className="mt-6 text-lg leading-relaxed text-neutral-700">
          {a.resume}
        </p>
      )}
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="mt-8 w-full bg-neutral-100" />
      )}
      {a.contenu.trim() && (
        <div className="mt-8">
          <Markdown texte={a.contenu} />
        </div>
      )}
      {profil?.role === "admin" && (
        <Link
          href={`/admin/vitrine/actualites/${a.id}`}
          className="mt-12 inline-block text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
        >
          Modifier cette actualité
        </Link>
      )}
    </article>
  );
}
