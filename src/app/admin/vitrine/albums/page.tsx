import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  COLONNES_ALBUM,
  formaterDateCourte,
  urlImageVitrine,
  type Album,
} from "@/lib/vitrine";

export const metadata: Metadata = { title: "Albums photos" };

export default function PageAlbums() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  await exigerAdmin();
  const supabase = await createClient();
  const [{ data: albums }, { data: photos }] = await Promise.all([
    supabase
      .from("albums")
      .select(COLONNES_ALBUM)
      .order("date_album", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("album_photos")
      .select("album_id, image_cle, ordre")
      .order("ordre")
      .limit(5000),
  ]);
  const photosDe = (id: string) =>
    (photos ?? []).filter((p) => p.album_id === id);

  return (
    <div className="max-w-4xl">
      <Link
        href="/admin/vitrine"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Vitrine
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Albums photos</h1>
        <Link
          href="/admin/vitrine/albums/nouveau"
          className="bg-neutral-900 px-4 py-2 text-sm text-white hover:bg-neutral-700"
        >
          Nouvel album
        </Link>
      </div>
      <p className="mt-2 text-sm text-neutral-600">
        La vie de la communauté en images : excursions, ateliers, expositions,
        conférences, maquettes… Les albums publiés apparaissent en bas de la
        page Actualités.
      </p>

      {albums?.length ? (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {(albums as Album[]).map((a) => {
            const liste = photosDe(a.id);
            const couverture = urlImageVitrine(
              (liste[0]?.image_cle as string | undefined) ?? null,
              400,
            );
            return (
              <li key={a.id}>
                <Link
                  href={`/admin/vitrine/albums/${a.id}`}
                  className="group block"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-neutral-100">
                    {couverture && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={couverture}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <p className="mt-2 font-medium group-hover:underline group-hover:underline-offset-4">
                    {a.titre}
                  </p>
                  <p className="text-sm text-neutral-500">
                    {liste.length} photo{liste.length > 1 ? "s" : ""}
                    {a.date_album && ` · ${formaterDateCourte(a.date_album)}`}
                    {" · "}
                    <span
                      className={
                        a.publie ? "text-emerald-700" : "text-neutral-500"
                      }
                    >
                      {a.publie ? "Publié" : "Brouillon"}
                    </span>
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-8 border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          Aucun album pour l&apos;instant.
        </p>
      )}
    </div>
  );
}
