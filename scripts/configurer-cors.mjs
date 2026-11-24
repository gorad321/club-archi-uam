// Configure les règles CORS du bucket Backblaze pour autoriser l'envoi depuis le site.
// Usage : npm run b2:cors
//
// L'interface web de Backblaze ne propose que des règles de lecture : l'envoi
// direct depuis le navigateur (PUT, POST, en-tête ETag) exige des règles
// personnalisées, posées ici via l'API S3.
//
// Si la clé du site n'a pas le droit de modifier le bucket (erreur AccessDenied),
// crée dans Backblaze une clé temporaire « All buckets / Read and Write »
// avec une durée de 3600 secondes, ajoute-la dans .env.local :
//   B2_ADMIN_KEY_ID=...
//   B2_ADMIN_APPLICATION_KEY=...
// relance le script, puis retire ces deux lignes.

import { GetBucketCorsCommand, PutBucketCorsCommand, S3Client } from "@aws-sdk/client-s3";

const manquantes = ["B2_ENDPOINT", "B2_REGION", "B2_BUCKET", "B2_KEY_ID", "B2_APPLICATION_KEY"].filter(
  (v) => !process.env[v],
);
if (manquantes.length) {
  console.error(`✗ Variables manquantes dans .env.local : ${manquantes.join(", ")}`);
  process.exit(1);
}

const cleAdmin = process.env.B2_ADMIN_KEY_ID && process.env.B2_ADMIN_APPLICATION_KEY;
const s3 = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION,
  credentials: {
    accessKeyId: cleAdmin ? process.env.B2_ADMIN_KEY_ID : process.env.B2_KEY_ID,
    secretAccessKey: cleAdmin ? process.env.B2_ADMIN_APPLICATION_KEY : process.env.B2_APPLICATION_KEY,
  },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

const origines = new Set(["http://localhost:3000"]);
if (process.env.NEXT_PUBLIC_SITE_URL) origines.add(process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, ""));
for (const o of (process.env.B2_CORS_ORIGINS ?? "").split(",")) if (o.trim()) origines.add(o.trim().replace(/\/$/, ""));

const Bucket = process.env.B2_BUCKET;

try {
  await s3.send(
    new PutBucketCorsCommand({
      Bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            ID: "envoi-depuis-le-site",
            AllowedOrigins: [...origines],
            AllowedMethods: ["GET", "HEAD", "PUT", "POST", "DELETE"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag", "x-amz-request-id"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );
  const { CORSRules } = await s3.send(new GetBucketCorsCommand({ Bucket }));
  console.log(`✓ Règles CORS appliquées au bucket « ${Bucket} »`);
  console.log(`  Origines autorisées : ${CORSRules?.[0]?.AllowedOrigins?.join(", ")}`);
  console.log("  (prise en compte par Backblaze en environ 1 minute)");
} catch (e) {
  const code = e?.name ?? e?.Code ?? "";
  console.error(`✗ Échec : ${code} ${e?.message ?? e}`);
  if (/AccessDenied|Unauthorized|InvalidAccessKeyId/i.test(code + (e?.message ?? ""))) {
    console.error(
      "\n→ La clé utilisée n'a pas le droit de modifier le bucket.\n" +
        "  Crée une clé temporaire « All buckets / Read and Write » (durée 3600 s) dans Backblaze,\n" +
        "  mets-la dans B2_ADMIN_KEY_ID et B2_ADMIN_APPLICATION_KEY (.env.local), relance, puis retire-la.",
    );
  }
  process.exit(1);
}
