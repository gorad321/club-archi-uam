import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import {
  COLONNES_ALBUM,
  formaterDateCourte,
  type Album,
  type PhotoAlbum,
} from "@/lib/vitrine";
import { GrillePhotos } from "./GrillePhotos";

export const metadata: Metadata = { title: "Album photos" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageAlbum({
  params,
}: PageProps<"/actualites/albums/[id]">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-24 pt-12">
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
  params: PageProps<"/actualites/albums/[id]">["params"];
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await connection();
  const supabase = await createClient();
  const [{ data }, { data: photos }, profil] = await Promise.all([
    supabase.from("albums").select(COLONNES_ALBUM).eq("id", id).maybeSingle(),
    supabase
      .from("album_photos")
      .select("id, album_id, image_cle, legende, ordre")
      .eq("album_id", id)
      .order("ordre")
      .order("created_at"),
    getProfilCourant(),
  ]);
  const album = data as Album | null;
  if (!album) notFound(); // inexistant, ou brouillon pour un non-admin
  const liste = (photos ?? []) as PhotoAlbum[];

  return (
    <article>
      <Link
        href="/actualites"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Actualités
      </Link>
      {!album.publie && (
        <p className="mt-4 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Brouillon : seuls les admins voient cet album.
        </p>
      )}
      <p className="mt-6 text-xs uppercase tracking-[0.15em] text-neutral-500">
        Album photos
        {album.date_album && ` · ${formaterDateCourte(album.date_album)}`}
        {` · ${liste.length} photo${liste.length > 1 ? "s" : ""}`}
      </p>
      <h1 className="mt-2 text-4xl font-semibold leading-tight tracking-tight">
        {album.titre}
      </h1>
      {album.description && (
        <p className="mt-4 max-w-3xl text-lg text-neutral-600">
          {album.description}
        </p>
      )}
      <div className="mt-10">
        {liste.length ? (
          <GrillePhotos photos={liste} />
        ) : (
          <p className="text-neutral-500">Les photos arrivent bientôt.</p>
        )}
      </div>
      {profil?.role === "admin" && (
        <Link
          href={`/admin/vitrine/albums/${album.id}`}
          className="mt-12 inline-block text-sm text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
        >
          Modifier cet album
        </Link>
      )}
    </article>
  );
}
