// Vérifie que la connexion à Backblaze fonctionne avec les clés de .env.local.
// Usage : npm run b2:test
// Envoie un petit fichier de test, le relit, puis le supprime.

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const manquantes = ["B2_ENDPOINT", "B2_REGION", "B2_BUCKET", "B2_KEY_ID", "B2_APPLICATION_KEY"].filter(
  (v) => !process.env[v],
);
if (manquantes.length) {
  console.error(`✗ Variables manquantes dans .env.local : ${manquantes.join(", ")}`);
  process.exit(1);
}

const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: { accessKeyId: process.env.B2_KEY_ID, secretAccessKey: process.env.B2_APPLICATION_KEY },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});
const Bucket = process.env.B2_BUCKET;
const Key = `tests/verification-${Date.now()}.txt`;
const contenu = "Club Architecture UAM — test de connexion";

try {
  await s3.send(new PutObjectCommand({ Bucket, Key, Body: contenu, ContentType: "text/plain" }));
  console.log("✓ Écriture OK");
  const lu = await (await s3.send(new GetObjectCommand({ Bucket, Key }))).Body.transformToString();
  if (lu !== contenu) throw new Error("Le contenu relu ne correspond pas");
  console.log("✓ Lecture OK");
  await s3.send(new DeleteObjectCommand({ Bucket, Key }));
  console.log("✓ Suppression OK");
  console.log(`\nBackblaze est bien connecté (bucket « ${Bucket} »).`);
} catch (e) {
  console.error(`✗ Échec : ${e?.name ?? ""} ${e?.message ?? e}`);
  process.exit(1);
}
