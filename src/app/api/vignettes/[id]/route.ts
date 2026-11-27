import { NextResponse, type NextRequest } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { b2, bucketB2 } from "@/lib/b2";

/**
 * Vignette de couverture d'un travail, redimensionnée et compressée (WebP).
 * - Évite d'envoyer des images de plusieurs Mo dans la galerie (important en 4G).
 * - Visiteur non connecté : image minuscule et floutée côté serveur ; l'image nette
 *   n'est jamais envoyée, même en fouillant le code de la page.
 * Les règles d'accès de la base décident quels travaux sont visibles.
 */

const LARGEURS = [480, 960, 1600] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/vignettes/[id]">,
) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });

  const demandee = Number(request.nextUrl.searchParams.get("l")) || 480;
  const largeur = LARGEURS.find((l) => l >= demandee) ?? 1600;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: travail } = await supabase
    .from("travaux")
    .select("statut, couverture:fichiers!travaux_couverture_fk(cle_b2)")
    .eq("id", id)
    .maybeSingle();

  const cle = (travail?.couverture as unknown as { cle_b2: string } | null)
    ?.cle_b2;
  if (!travail || !cle) return new NextResponse(null, { status: 404 });

  const flou = !user;

  try {
    const objet = await b2().send(
      new GetObjectCommand({ Bucket: bucketB2(), Key: cle }),
    );
    const source = Buffer.from(await objet.Body!.transformToByteArray());
    const image = flou
      ? await sharp(source)
          .rotate()
          .resize(48)
          .blur(3)
          .webp({ quality: 40 })
          .toBuffer()
      : await sharp(source)
          .rotate()
          .resize({ width: largeur, withoutEnlargement: true })
          .webp({ quality: 78 })
          .toBuffer();

    const publique = travail.statut === "valide";
    return new NextResponse(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/webp",
        // Travaux validés : mis en cache (navigateur 1 jour, CDN 7 jours). Sinon privé.
        "Cache-Control": publique
          ? "public, max-age=86400, s-maxage=604800"
          : "private, max-age=300",
        Vary: "Cookie",
      },
    });
  } catch (e) {
    console.error("[vignettes]", e);
    return new NextResponse(null, { status: 502 });
  }
}
