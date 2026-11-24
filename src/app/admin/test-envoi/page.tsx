import type { Metadata } from "next";
import Link from "next/link";
import { GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { exigerAdmin } from "@/lib/auth";
import { b2, bucketB2, prefixeEnvois } from "@/lib/b2";
import { formaterTaille } from "@/lib/fichiers";
import { ZoneEnvoiTest } from "./ZoneEnvoiTest";
import { supprimerFichierTest } from "./actions";

export const metadata: Metadata = { title: "Test d'envoi" };

/**
 * Page provisoire (étape 2) pour vérifier que l'envoi vers Backblaze fonctionne.
 * Elle sera remplacée par le formulaire « Proposer un travail » à l'étape 3.
 */
export default async function PageTestEnvoi() {
  const profil = await exigerAdmin();

  let fichiers: { cle: string; nom: string; taille: number; date: Date | undefined; url: string }[] = [];
  let erreur: string | null = null;

  try {
    const s3 = b2();
    const Bucket = bucketB2();
    const liste = await s3.send(
      new ListObjectsV2Command({ Bucket, Prefix: prefixeEnvois(profil.id), MaxKeys: 50 }),
    );
    fichiers = await Promise.all(
      (liste.Contents ?? [])
        .sort((a, b) => (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0))
        .map(async (o) => {
          const cle = o.Key!;
          const nom = cle.split("/").pop()!;
          const url = await getSignedUrl(
            s3,
            new GetObjectCommand({
              Bucket,
              Key: cle,
              ResponseContentDisposition: `attachment; filename="${nom}"`,
            }),
            { expiresIn: 300 },
          );
          return { cle, nom, taille: o.Size ?? 0, date: o.LastModified, url };
        }),
    );
  } catch (e) {
    console.error("[test-envoi]", e);
    erreur = e instanceof Error ? e.message : "Erreur inconnue";
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-16">
      <Link href="/admin" className="text-sm text-neutral-500 hover:text-neutral-900">
        ← Espace admin
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Test d&apos;envoi vers Backblaze</h1>
      <p className="mt-2 text-neutral-600">
        Page provisoire pour vérifier le stockage. Les gros fichiers (plus de 20 Mo) partent en morceaux de 10 Mo :
        coupe ta connexion pendant l&apos;envoi pour vérifier qu&apos;il reprend tout seul.
      </p>

      {erreur && (
        <p className="mt-6 border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          Connexion à Backblaze impossible : {erreur}
        </p>
      )}

      <div className="mt-8">
        <ZoneEnvoiTest />
      </div>

      <h2 className="mt-12 text-lg font-semibold">Mes fichiers envoyés ({fichiers.length})</h2>
      {fichiers.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-500">Aucun fichier pour l&apos;instant.</p>
      ) : (
        <ul className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200">
          {fichiers.map((f) => (
            <li key={f.cle} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{f.nom}</p>
                <p className="text-neutral-500">
                  {formaterTaille(f.taille)} · {f.date?.toLocaleString("fr-FR") ?? ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <a href={f.url} className="underline underline-offset-4">
                  Télécharger
                </a>
                <form action={supprimerFichierTest}>
                  <input type="hidden" name="cle" value={f.cle} />
                  <button type="submit" className="text-red-700 hover:underline">
                    Supprimer
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
