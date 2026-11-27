import "server-only";
import { createClient } from "@supabase/supabase-js";
import {
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import { b2, bucketB2 } from "@/lib/b2";
import { prevenirStockage } from "@/lib/email";
import { GO, PALIERS_GO } from "@/lib/stockage-regles";

/**
 * Mesure de l'espace réellement occupé dans Backblaze (tous les fichiers du bucket :
 * travaux, versions précédentes, images de la vitrine, envois pas encore rattachés).
 * Lancée chaque nuit avec le nettoyage, ou à la main depuis Admin > Stockage.
 */

export type Releve = {
  octets: number;
  objets: number;
  details: Record<string, number>;
};

export async function mesurerBucket(): Promise<Releve> {
  const releve: Releve = { octets: 0, objets: 0, details: {} };
  let jeton: string | undefined;
  do {
    const r: ListObjectsV2CommandOutput = await b2().send(
      new ListObjectsV2Command({
        Bucket: bucketB2(),
        ContinuationToken: jeton,
      }),
    );
    for (const o of r.Contents ?? []) {
      const taille = o.Size ?? 0;
      const dossier = (o.Key ?? "").split("/")[0] + "/";
      releve.octets += taille;
      releve.objets++;
      releve.details[dossier] = (releve.details[dossier] ?? 0) + taille;
    }
    jeton = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (jeton);
  return releve;
}

function clientService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !cle)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante dans .env.local");
  return createClient(url, cle, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Relevé nocturne (clé service : appelé par la tâche planifiée uniquement). */
export async function releverEtAlerter(): Promise<Releve> {
  const releve = await mesurerBucket();
  await clientService().from("stockage_releves").insert(releve);
  await verifierPaliers(releve.octets);
  return releve;
}

/**
 * Prévient les admins par email quand un palier est franchi (8 Go, 10 Go, 25 Go…),
 * une seule fois par palier. Si l'espace redescend (nettoyage), le palier est
 * « réarmé » et sera signalé de nouveau s'il est refranchi.
 */
export async function verifierPaliers(octets: number) {
  const db = clientService();
  const { data } = await db.from("stockage_alertes").select("palier_go");
  const deja = new Set((data ?? []).map((a) => a.palier_go as number));
  const atteints = PALIERS_GO.filter((p) => octets >= p * GO);

  const aRearmer = [...deja].filter((p) => octets < p * GO);
  if (aRearmer.length)
    await db.from("stockage_alertes").delete().in("palier_go", aRearmer);

  const nouveaux = atteints.filter((p) => !deja.has(p));
  if (!nouveaux.length) return;
  await db
    .from("stockage_alertes")
    .insert(nouveaux.map((palier_go) => ({ palier_go, octets })));
  // Un seul email, pour le palier le plus haut franchi
  await prevenirStockage(Math.max(...nouveaux), octets);
}
