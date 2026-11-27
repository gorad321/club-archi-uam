import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

/**
 * Client S3 vers Backblaze B2. Uniquement côté serveur : il contient la clé secrète.
 * Le navigateur ne reçoit que des URLs signées, valables quelques minutes.
 */

function variable(nom: string): string {
  const v = process.env[nom]?.trim(); // .trim() : retours chariot Windows éventuels
  if (!v)
    throw new Error(
      `Variable d'environnement manquante : ${nom} (voir .env.local.example)`,
    );
  return v;
}

let client: S3Client | null = null;

export function b2(): S3Client {
  if (!client) {
    client = new S3Client({
      endpoint: variable("B2_ENDPOINT"),
      region: variable("B2_REGION"),
      credentials: {
        accessKeyId: variable("B2_KEY_ID"),
        secretAccessKey: variable("B2_APPLICATION_KEY"),
      },
      // B2 ne gère pas les sommes de contrôle automatiques ajoutées par les SDK AWS récents
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

export function bucketB2(): string {
  return variable("B2_BUCKET");
}

/** Durée de validité des URLs signées données au navigateur. */
export const DUREE_URL_SIGNEE_S = 15 * 60;

/** Dossier où arrivent les fichiers d'un utilisateur avant d'être rattachés à un travail. */
export function prefixeEnvois(userId: string) {
  return `envois/${userId}/`;
}

/** Nom de fichier sans caractères problématiques, en gardant l'extension. */
export function assainirNomFichier(nom: string): string {
  const base = nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // retire les accents
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return (base || "fichier").slice(-120);
}

export function nouvelleCleEnvoi(userId: string, nomFichier: string) {
  return `${prefixeEnvois(userId)}${crypto.randomUUID()}/${assainirNomFichier(nomFichier)}`;
}

/**
 * Lien temporaire pour ouvrir (inline) ou télécharger (attachment) un fichier du bucket privé.
 * À n'appeler qu'après avoir vérifié les droits de la personne.
 */
export async function urlSignee(
  cle: string,
  nom: string,
  mode: "inline" | "attachment",
  dureeS = 3600,
  typeContenu?: string,
) {
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
  const nomSur = nom.replace(/["\\\r\n]/g, "_");
  return getSignedUrl(
    b2(),
    new GetObjectCommand({
      Bucket: bucketB2(),
      Key: cle,
      ResponseContentDisposition: `${mode}; filename="${nomSur}"; filename*=UTF-8''${encodeURIComponent(nom)}`,
      ...(typeContenu ? { ResponseContentType: typeContenu } : {}),
    }),
    { expiresIn: dureeS },
  );
}
