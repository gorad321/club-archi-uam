import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COLONNES_ALBUM, type Album, type PhotoAlbum } from "@/lib/vitrine";
import { FormulaireAlbum, PhotosAlbum, SuppressionAlbum } from "./GestionAlbum";

export const metadata: Metadata = { title: "Album photos" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageAlbumAdmin(
  props: PageProps<"/admin/vitrine/albums/[id]">,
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
}: PageProps<"/admin/vitrine/albums/[id]">) {
  await exigerAdmin();
  const { id } = await params;
  const { cree } = await searchParams;
  let album: Album | null = null;
  let photos: PhotoAlbum[] = [];
  if (id !== "nouveau") {
    if (!UUID.test(id)) notFound();
    const supabase = await createClient();
    const [{ data }, { data: liste }] = await Promise.all([
      supabase.from("albums").select(COLONNES_ALBUM).eq("id", id).maybeSingle(),
      supabase
        .from("album_photos")
        .select("id, album_id, image_cle, legende, ordre")
        .eq("album_id", id)
        .order("ordre")
        .order("created_at"),
    ]);
    if (!data) notFound();
    album = data as Album;
    photos = (liste ?? []) as PhotoAlbum[];
  }

  return (
    <div className="max-w-5xl space-y-10">
      <div>
        <Link
          href="/admin/vitrine/albums"
          className="text-sm text-neutral-500 hover:text-neutral-900"
        >
          ← Albums photos
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {album ? album.titre : "Nouvel album"}
          </h1>
          {album?.publie && (
            <Link
              href={`/actualites/albums/${album.id}`}
              className="text-sm underline underline-offset-4"
            >
              Voir la page publique
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-3xl">
        <FormulaireAlbum album={album} vientDEtreCree={cree === "1"} />
      </div>

      {album && (
        <>
          <section>
            <h2 className="mb-4 text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
              Photos · {photos.length}
            </h2>
            <PhotosAlbum albumId={album.id} photos={photos} />
          </section>
          <SuppressionAlbum id={album.id} />
        </>
      )}
    </div>
  );
}
