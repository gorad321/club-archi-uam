import "server-only";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { b2, bucketB2, prefixeEnvois } from "@/lib/b2";
import { extensionDe, infoFichier, TAILLE_MAX_OCTETS } from "@/lib/fichiers";
import { verifierShapefile } from "@/lib/zip";

export type FichierVerifie = { taille: number; typeMime: string | null };

/**
 * Vérifie qu'un fichier envoyé par `userId` est bien arrivé sur Backblaze, dans son dossier,
 * au bon format et à la bonne taille (et que le zip d'un shapefile est complet).
 */
export async function verifierFichierEnvoye(
  userId: string,
  cle: string,
  nom: string,
): Promise<
  { ok: true; fichier: FichierVerifie } | { ok: false; erreur: string }
> {
  if (
    typeof cle !== "string" ||
    !cle.startsWith(prefixeEnvois(userId)) ||
    cle.includes("..")
  )
    return { ok: false, erreur: `${nom} : fichier invalide, renvoie-le.` };
  if (!infoFichier(cle))
    return { ok: false, erreur: `Format non accepté : ${nom}` };

  const tete = await b2()
    .send(new HeadObjectCommand({ Bucket: bucketB2(), Key: cle }))
    .catch(() => null);
  if (!tete)
    return {
      ok: false,
      erreur: `${nom} n'est pas arrivé sur le stockage. Renvoie-le.`,
    };

  const taille = tete.ContentLength ?? 0;
  if (taille <= 0 || taille > TAILLE_MAX_OCTETS)
    return { ok: false, erreur: `${nom} dépasse la taille maximale (500 Mo).` };

  if (extensionDe(cle) === "zip") {
    const probleme = await verifierShapefile(cle, nom, taille);
    if (probleme) return { ok: false, erreur: probleme };
  }
  return { ok: true, fichier: { taille, typeMime: tete.ContentType ?? null } };
}
