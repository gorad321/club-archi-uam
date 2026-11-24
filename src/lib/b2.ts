import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

/**
 * Client S3 vers Backblaze B2. Uniquement côté serveur : il contient la clé secrète.
 * Le navigateur ne reçoit que des URLs signées, valables quelques minutes.
 */

function variable(nom: string): string {
  const v = process.env[nom];
  if (!v) throw new Error(`Variable d'environnement manquante : ${nom} (voir .env.local.example)`);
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
