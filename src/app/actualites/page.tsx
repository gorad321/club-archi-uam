import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import {
  CATEGORIES_ACTUALITE,
  COLONNES_ACTUALITE,
  COLONNES_ALBUM,
  estAVenir,
  estCategorieActualite,
  formaterDateCourte,
  urlImageVitrine,
  type Actualite,
  type Album,
  type CategorieActualite,
} from "@/lib/vitrine";
import {
  CarteActualite,
  trierActualites,
} from "@/components/vitrine/CarteActualite";

export const metadata: Metadata = { title: "Actualités" };

export default function PageActualites({
  searchParams,
}: PageProps<"/actualites">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-24 pt-16">
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
        Vie de la communauté
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        L&apos;actualité du Club
      </h1>
      <div className="mt-6 max-w-3xl space-y-3 text-lg text-neutral-600">
        <p>Restez informés de la vie du Club d&apos;Architecture de l&apos;UAM !</p>
        <p className="text-base">
          Activités du club, conférences, ateliers, formations, expositions,
          concours, événements universitaires et annonces importantes : un
          espace pour ne rien manquer des initiatives, des rencontres et des
          opportunités qui font vivre notre communauté architecturale.
        </p>
      </div>
      <Suspense
        fallback={<div className="mt-12 h-72 animate-pulse bg-neutral-100" />}
      >
        <Contenu searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/actualites">["searchParams"];
}) {
  await connection(); // dates « à venir » calculées à chaque visite
  const sp = await searchParams;
  const brut = typeof sp.categorie === "string" ? sp.categorie : "";
  const categorie: CategorieActualite | null = estCategorieActualite(brut)
    ? brut
    : null;

  const supabase = await createClient();
  const [{ data }, { data: albums }, { data: photos }, profil] =
    await Promise.all([
      supabase
        .from("actualites")
        .select(COLONNES_ACTUALITE)
        .eq("publie", true)
        .limit(300),
      supabase
        .from("albums")
        .select(COLONNES_ALBUM)
        .eq("publie", true)
        .order("date_album", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(60),
      supabase
        .from("album_photos")
        .select("album_id, image_cle, ordre")
        .order("ordre")
        .limit(5000),
      getProfilCourant(),
    ]);
  const toutes = trierActualites((data ?? []) as Actualite[]);
  const actus = categorie
    ? toutes.filter((a) => a.categorie === categorie)
    : toutes;
  const prochaines = toutes
    .filter((a) => estAVenir(a.date_evenement))
    .slice(0, 6);
  const listeAlbums = (albums ?? []) as Album[];
  const albumsPublies = new Set(listeAlbums.map((a) => a.id));
  const photosDe = (id: string) =>
    (photos ?? []).filter((p) => p.album_id === id);

  const puce = (actif: boolean) =>
    `whitespace-nowrap border px-3 py-1.5 text-sm transition ${
      actif
        ? "border-neutral-900 bg-neutral-900 text-white"
        : "border-neutral-300 hover:border-neutral-900"
    }`;

  return (
    <>
      {profil?.role === "admin" && (
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link
            href="/admin/vitrine/actualites/nouvelle"
            className="underline underline-offset-4"
          >
            + Publier une actualité
          </Link>
          <Link
            href="/admin/vitrine/albums"
            className="underline underline-offset-4"
          >
            + Gérer les albums photos
          </Link>
        </div>
      )}

      {/* Agenda : les prochaines dates en un coup d'œil */}
      {prochaines.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            Prochainement
          </h2>
          <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
            {prochaines.map((a) => {
              const d = new Date(`${a.date_evenement}T12:00:00`);
              return (
                <li key={a.id}>
                  <Link
                    href={`/actualites/${a.id}`}
                    className="flex items-center gap-5 py-4 hover:bg-neutral-50"
                  >
                    <div className="w-16 shrink-0 text-center">
                      <p className="text-3xl font-light leading-none tabular-nums">
                        {d.getDate()}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.1em] text-neutral-500">
                        {d.toLocaleDateString("fr-FR", { month: "short" })}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{a.titre}</p>
                      <p className="text-sm text-neutral-500">
                        {[
                          CATEGORIES_ACTUALITE[a.categorie]?.court,
                          d.toLocaleDateString("fr-FR", { weekday: "long" }),
                          a.horaire,
                          a.lieu,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span className="hidden text-sm text-neutral-400 sm:block">
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight">
          Toutes les actualités
        </h2>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
          <Link href="/actualites" className={puce(!categorie)} scroll={false}>
            Tout
          </Link>
          {(Object.keys(CATEGORIES_ACTUALITE) as CategorieActualite[]).map(
            (c) => (
              <Link
                key={c}
                href={categorie === c ? "/actualites" : `/actualites?categorie=${c}`}
                className={puce(categorie === c)}
                scroll={false}
              >
                {CATEGORIES_ACTUALITE[c].court}
              </Link>
            ),
          )}
        </div>
        {categorie && (
          <p className="mt-3 max-w-3xl text-sm text-neutral-500">
            {CATEGORIES_ACTUALITE[categorie].aide}
          </p>
        )}

        {actus.length ? (
          <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {actus.map((a) => (
              <li key={a.id}>
                <CarteActualite a={a} albumsPublies={albumsPublies} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-10 border border-dashed border-neutral-300 p-12 text-center text-neutral-500">
            {categorie
              ? "Aucune actualité dans cette catégorie pour le moment."
              : "Aucune actualité pour le moment. Reviens bientôt !"}
          </p>
        )}
      </section>

      {/* Galerie : la vie de la communauté en images */}
      {listeAlbums.length > 0 && (
        <section className="mt-24 border-t border-neutral-200 pt-12">
          <h2 className="text-2xl font-semibold tracking-tight">
            La vie de la communauté en images
          </h2>
          <p className="mt-2 max-w-2xl text-neutral-600">
            Excursions, ateliers, expositions, conférences, maquettes et
            événements.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3">
            {listeAlbums.map((al) => {
              const liste = photosDe(al.id);
              const couverture = urlImageVitrine(
                (liste[0]?.image_cle as string | undefined) ?? null,
                800,
              );
              return (
                <li key={al.id}>
                  <Link
                    href={`/actualites/albums/${al.id}`}
                    className="group block"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-neutral-100">
                      {couverture && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={couverture}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>
                    <p className="mt-3 font-medium group-hover:underline group-hover:underline-offset-4">
                      {al.titre}
                    </p>
                    <p className="text-sm text-neutral-500">
                      {liste.length} photo{liste.length > 1 ? "s" : ""}
                      {al.date_album && ` · ${formaterDateCourte(al.date_album)}`}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
