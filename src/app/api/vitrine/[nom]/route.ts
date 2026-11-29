import { NextResponse, type NextRequest } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { b2, bucketB2 } from "@/lib/b2";
import { CLE_IMAGE_VITRINE } from "@/lib/vitrine";

/**
 * Images de la vitrine (photos du bureau, images des actualités, photos des albums), redimensionnées.
 * Servies seulement si elles sont utilisées par un élément visible pour la personne
 * (une actualité en brouillon reste invisible pour les visiteurs).
 * Chaque image a un nom unique jamais réutilisé : elle peut être mise en cache longtemps.
 */

const LARGEURS = [400, 800, 1600] as const;

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/vitrine/[nom]">,
) {
  const { nom } = await ctx.params;
  const cle = `vitrine/${nom}`;
  if (!CLE_IMAGE_VITRINE.test(cle))
    return new NextResponse(null, { status: 404 });

  const demandee = Number(request.nextUrl.searchParams.get("l")) || 800;
  const largeur = LARGEURS.find((l) => l >= demandee) ?? 1600;

  const supabase = await createClient();
  const [{ data: membre }, { data: actu }, { data: photo }] = await Promise.all([
    supabase
      .from("bureau")
      .select("id")
      .eq("photo_cle", cle)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("actualites")
      .select("publie")
      .eq("image_cle", cle)
      .limit(1)
      .maybeSingle(),
    // Les règles de la base ne renvoient que les photos des albums publiés (sauf aux admins)
    supabase
      .from("album_photos")
      .select("albums(publie)")
      .eq("image_cle", cle)
      .limit(1)
      .maybeSingle(),
  ]);
  if (!membre && !actu && !photo)
    return new NextResponse(null, { status: 404 });
  const album = photo?.albums as unknown as { publie: boolean } | null;
  const publique = !!membre || !!actu?.publie || !!album?.publie;

  try {
    const objet = await b2().send(
      new GetObjectCommand({ Bucket: bucketB2(), Key: cle }),
    );
    const source = Buffer.from(await objet.Body!.transformToByteArray());
    const image = await sharp(source)
      .resize({ width: largeur, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return new NextResponse(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": publique
          ? "public, max-age=604800, s-maxage=2592000, immutable"
          : "private, max-age=300",
      },
    });
  } catch (e) {
    console.error("[vitrine]", e);
    return new NextResponse(null, { status: 502 });
  }
}
