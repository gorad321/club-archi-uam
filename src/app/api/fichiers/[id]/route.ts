import { NextResponse, type NextRequest } from "next/server";
import { getProfilCourant } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { urlSignee } from "@/lib/b2";
import { FORMATS_APERCU } from "@/lib/fichiers";
import { peutVisionner } from "@/lib/visionneuse";

/**
 * Ouvrir (?mode=inline) ou télécharger (?mode=attachment) un fichier.
 * 1. vérifie que la personne a le droit de voir ce fichier (règles de la base) ;
 * 2. comptes externes : ouverture des aperçus (PDF, images) seulement, jamais de téléchargement ;
 * 3. note l'accès dans le journal ;
 * 4. redirige vers un lien Backblaze valable 5 minutes.
 * Les liens de la page ne périment donc jamais, même si elle reste ouverte longtemps.
 *
 * ?format=json (visionneuse du site) : renvoie { url } au lieu de rediriger,
 * avec un lien valable 30 minutes (les gros PDF se chargent par morceaux).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TYPES_CONTENU: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/fichiers/[id]">,
) {
  const { id } = await ctx.params;
  const json = request.nextUrl.searchParams.get("format") === "json";
  const erreur = (message: string, status: number) =>
    json
      ? NextResponse.json({ erreur: message }, { status })
      : new NextResponse(message, { status });

  if (!UUID.test(id)) return erreur("Fichier introuvable", 404);

  const profil = await getProfilCourant();
  if (!profil) {
    if (json) return erreur("Connecte-toi pour voir ce fichier.", 401);
    const url = new URL("/connexion", request.url);
    url.searchParams.set(
      "suivant",
      request.nextUrl.pathname + request.nextUrl.search,
    );
    return NextResponse.redirect(url);
  }

  const supabase = await createClient();
  const { data: f } = await supabase
    .from("fichiers")
    .select("id, nom, cle_b2, extension, supprime_le")
    .eq("id", id)
    .maybeSingle();
  if (!f || f.supprime_le) return erreur("Fichier introuvable", 404);

  const extension = f.extension as string;
  const estMembre = profil.role === "membre" || profil.role === "admin";

  if (json) {
    if (!peutVisionner(extension, estMembre)) {
      return erreur(
        "La consultation des fichiers sources est réservée aux membres UAM.",
        403,
      );
    }
    await supabase.rpc("journaliser_acces", {
      p_fichier: id,
      p_mode: "inline",
    });
    const url = await urlSignee(
      f.cle_b2 as string,
      f.nom as string,
      "inline",
      1800,
      TYPES_CONTENU[extension],
    );
    return NextResponse.json(
      { url },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const demande =
    request.nextUrl.searchParams.get("mode") === "attachment"
      ? "attachment"
      : "inline";
  const apercu = FORMATS_APERCU.has(extension);

  if (!estMembre && !(demande === "inline" && apercu)) {
    return erreur(
      "Le téléchargement des fichiers sources est réservé aux membres UAM.",
      403,
    );
  }
  // Un fichier non affichable dans le navigateur est toujours téléchargé
  const mode = apercu ? demande : "attachment";

  await supabase.rpc("journaliser_acces", { p_fichier: id, p_mode: mode });
  const lien = await urlSignee(
    f.cle_b2 as string,
    f.nom as string,
    mode,
    300,
    mode === "inline" ? TYPES_CONTENU[extension] : undefined,
  );
  return NextResponse.redirect(lien, {
    headers: { "Cache-Control": "no-store" },
  });
}
