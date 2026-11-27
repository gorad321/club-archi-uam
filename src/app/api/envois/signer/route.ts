import { NextResponse, type NextRequest } from "next/server";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  ListPartsCommand,
  PutObjectCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createClient } from "@/lib/supabase/server";
import {
  b2,
  bucketB2,
  DUREE_URL_SIGNEE_S,
  nouvelleCleEnvoi,
  prefixeEnvois,
} from "@/lib/b2";
import { infoFichier, MORCEAUX_MAX } from "@/lib/fichiers";

/**
 * Signe une requête S3 pour Uppy (plugin @uppy/aws-s3, option signRequest).
 * Le fichier part ensuite du navigateur directement vers Backblaze :
 * il ne passe jamais par ce serveur.
 */

type Requete =
  | {
      method: "PUT";
      key: string;
      contentType?: string;
      uploadId?: undefined;
      partNumber?: undefined;
    }
  | { method: "PUT"; key: string; uploadId: string; partNumber: number }
  | { method: "POST"; key: string; uploadId?: string }
  | { method: "GET"; key: string; uploadId: string }
  | { method: "DELETE"; key: string; uploadId?: string };

const refus = (message: string, status = 400) =>
  NextResponse.json({ erreur: message }, { status });

export async function POST(request: NextRequest) {
  // 1. Seuls les membres actifs (et admins) peuvent envoyer des fichiers
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return refus("Connexion requise.", 401);

  const { data: profil } = await supabase
    .from("profiles")
    .select("role, statut")
    .eq("id", user.id)
    .single();
  if (
    !profil ||
    profil.statut !== "actif" ||
    !["membre", "admin"].includes(profil.role)
  ) {
    return refus("L'envoi de fichiers est réservé aux membres UAM.", 403);
  }

  let req: Requete;
  try {
    req = (await request.json()) as Requete;
  } catch {
    return refus("Requête invalide.");
  }
  if (!req || typeof req.key !== "string" || typeof req.method !== "string")
    return refus("Requête invalide.");

  const s3 = b2();
  const Bucket = bucketB2();
  const prefixe = prefixeEnvois(user.id);
  const opts = { expiresIn: DUREE_URL_SIGNEE_S };

  try {
    // 2. Nouveaux envois : c'est le serveur qui choisit la clé (dossier de l'utilisateur)
    const estNouvelEnvoi =
      (req.method === "PUT" && req.uploadId === undefined) ||
      (req.method === "POST" && !req.uploadId);

    if (estNouvelEnvoi) {
      if (!infoFichier(req.key)) return refus("Format de fichier non accepté.");
      const Key = nouvelleCleEnvoi(user.id, req.key);

      if (req.method === "PUT") {
        const contentType =
          "contentType" in req && req.contentType ? req.contentType : undefined;
        const url = await getSignedUrl(
          s3,
          new PutObjectCommand({ Bucket, Key, ContentType: contentType }),
          opts,
        );
        return NextResponse.json({
          url,
          key: Key,
          headers: contentType ? { "Content-Type": contentType } : undefined,
        });
      }
      const url = await getSignedUrl(
        s3,
        new CreateMultipartUploadCommand({ Bucket, Key }),
        opts,
      );
      return NextResponse.json({ url, key: Key });
    }

    // 3. Suite d'un envoi : la clé doit être dans le dossier de l'utilisateur
    if (!req.key.startsWith(prefixe) || req.key.includes(".."))
      return refus("Accès refusé.", 403);
    const Key = req.key;

    if (req.method === "PUT" && req.uploadId) {
      const n = Number(req.partNumber);
      if (!Number.isInteger(n) || n < 1 || n > MORCEAUX_MAX)
        return refus("Fichier trop volumineux.");
      const url = await getSignedUrl(
        s3,
        new UploadPartCommand({
          Bucket,
          Key,
          UploadId: req.uploadId,
          PartNumber: n,
        }),
        opts,
      );
      return NextResponse.json({ url });
    }
    if (req.method === "POST" && req.uploadId) {
      const url = await getSignedUrl(
        s3,
        new CompleteMultipartUploadCommand({
          Bucket,
          Key,
          UploadId: req.uploadId,
        }),
        opts,
      );
      return NextResponse.json({ url });
    }
    if (req.method === "GET" && req.uploadId) {
      const url = await getSignedUrl(
        s3,
        new ListPartsCommand({ Bucket, Key, UploadId: req.uploadId }),
        opts,
      );
      return NextResponse.json({ url });
    }
    if (req.method === "DELETE" && req.uploadId) {
      const url = await getSignedUrl(
        s3,
        new AbortMultipartUploadCommand({
          Bucket,
          Key,
          UploadId: req.uploadId,
        }),
        opts,
      );
      return NextResponse.json({ url });
    }
    if (req.method === "DELETE") {
      const url = await getSignedUrl(
        s3,
        new DeleteObjectCommand({ Bucket, Key }),
        opts,
      );
      return NextResponse.json({ url });
    }

    return refus("Opération non prise en charge.");
  } catch (e) {
    console.error("[envois/signer]", e);
    return refus("Le stockage est momentanément indisponible.", 500);
  }
}
