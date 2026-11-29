import "server-only";
import { createClient } from "@supabase/supabase-js";
import {
  DeleteObjectCommand,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3";
import { b2, bucketB2 } from "@/lib/b2";

/**
 * Nettoyage automatique (lancé chaque nuit en production, ou à la main par un admin) :
 * 1. travaux dans la corbeille depuis plus de 10 jours → supprimés avec leurs fichiers ;
 * 2. fichiers dans la corbeille depuis plus de 10 jours → supprimés ;
 * 3. fichiers envoyés il y a plus de 7 jours mais jamais rattachés à un travail → supprimés ;
 * 4. images de la vitrine envoyées il y a plus de 7 jours mais utilisées nulle part → supprimées ;
 * 5. inscriptions jamais confirmées par email depuis plus de 7 jours → supprimées
 *    (l'adresse redevient libre pour une nouvelle inscription).
 * Utilise la clé service_role (contourne les règles d'accès) : ne jamais appeler sans contrôle.
 */

const JOURS_CORBEILLE = 10;
const JOURS_ORPHELINS = 7;

function clientService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !cle)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante dans .env.local");
  return createClient(url, cle, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Suppression une par une (par lots de 10 en parallèle) : la suppression groupée S3
// exige une signature MD5 que les SDK récents n'envoient plus, et que B2 réclame.
async function supprimerObjets(cles: string[]) {
  const s3 = b2();
  for (let i = 0; i < cles.length; i += 10) {
    await Promise.all(
      cles
        .slice(i, i + 10)
        .map((Key) =>
          s3
            .send(new DeleteObjectCommand({ Bucket: bucketB2(), Key }))
            .catch((e) => console.error("[nettoyage]", Key, e)),
        ),
    );
  }
}

export type BilanNettoyage = {
  travaux: number;
  fichiers: number;
  orphelins: number;
  octetsLiberes: number;
  inscriptionsExpirees: number;
};

export async function nettoyer(): Promise<BilanNettoyage> {
  const db = clientService();
  const limiteCorbeille = new Date(
    Date.now() - JOURS_CORBEILLE * 86_400_000,
  ).toISOString();
  const bilan: BilanNettoyage = {
    travaux: 0,
    fichiers: 0,
    orphelins: 0,
    octetsLiberes: 0,
    inscriptionsExpirees: 0,
  };

  // 1. Travaux expirés
  const { data: travaux } = await db
    .from("travaux")
    .select(
      "id, fichiers!fichiers_travail_id_fkey(cle_b2, cle_precedente, taille)",
    )
    .eq("statut", "corbeille")
    .lt("supprime_le", limiteCorbeille);
  for (const t of travaux ?? []) {
    const fs = (t.fichiers ?? []) as {
      cle_b2: string;
      cle_precedente: string | null;
      taille: number;
    }[];
    await supprimerObjets(
      fs.flatMap((f) =>
        [f.cle_b2, f.cle_precedente].filter((c): c is string => !!c),
      ),
    );
    await db.from("travaux").update({ couverture_id: null }).eq("id", t.id);
    await db.from("travaux").delete().eq("id", t.id);
    bilan.travaux++;
    bilan.octetsLiberes += fs.reduce((s, f) => s + f.taille, 0);
  }

  // 2. Fichiers expirés
  const { data: fichiers } = await db
    .from("fichiers")
    .select("id, cle_b2, cle_precedente, taille")
    .lt("supprime_le", limiteCorbeille);
  if (fichiers?.length) {
    await supprimerObjets(
      fichiers.flatMap((f) =>
        [f.cle_b2, f.cle_precedente].filter((c): c is string => !!c),
      ),
    );
    await db
      .from("fichiers")
      .update({ apercu_pour: null })
      .in(
        "apercu_pour",
        fichiers.map((f) => f.id),
      );
    await db
      .from("fichiers")
      .delete()
      .in(
        "id",
        fichiers.map((f) => f.id),
      );
    bilan.fichiers = fichiers.length;
    bilan.octetsLiberes += fichiers.reduce(
      (s, f) => s + (f.taille as number),
      0,
    );
  }

  // 3. Envois orphelins (jamais rattachés à un travail)
  const utilisees = new Set<string>();
  for (let page = 0; ; page++) {
    const { data, error } = await db
      .from("fichiers")
      .select("cle_b2, cle_precedente")
      .range(page * 1000, page * 1000 + 999);
    // Sans la liste complète, on ne peut pas savoir ce qui est orphelin : on arrête tout
    if (error)
      throw new Error(`Liste des fichiers illisible : ${error.message}`);
    for (const f of data ?? []) {
      utilisees.add(f.cle_b2 as string);
      if (f.cle_precedente) utilisees.add(f.cle_precedente as string);
    }
    if (!data || data.length < 1000) break;
  }

  const limiteOrphelins = Date.now() - JOURS_ORPHELINS * 86_400_000;
  const orphelins: string[] = [];
  let jeton: string | undefined;
  do {
    const r = await b2().send(
      new ListObjectsV2Command({
        Bucket: bucketB2(),
        Prefix: "envois/",
        ContinuationToken: jeton,
      }),
    );
    for (const o of r.Contents ?? []) {
      if (
        o.Key &&
        !utilisees.has(o.Key) &&
        (o.LastModified?.getTime() ?? Date.now()) < limiteOrphelins
      ) {
        orphelins.push(o.Key);
        bilan.octetsLiberes += o.Size ?? 0;
      }
    }
    jeton = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (jeton);
  // 4. Images de la vitrine abandonnées (formulaire non enregistré)
  const lectures = await Promise.all([
    db.from("bureau").select("photo_cle").not("photo_cle", "is", null),
    db.from("actualites").select("image_cle").not("image_cle", "is", null),
    db.from("album_photos").select("image_cle"),
  ]);
  const echec = lectures.find((l) => l.error);
  if (echec)
    throw new Error(`Images de la vitrine illisibles : ${echec.error!.message}`);
  const [{ data: photos }, { data: images }, { data: photosAlbums }] =
    lectures;
  for (const x of photos ?? []) utilisees.add(x.photo_cle as string);
  for (const x of images ?? []) utilisees.add(x.image_cle as string);
  for (const x of photosAlbums ?? []) utilisees.add(x.image_cle as string);
  jeton = undefined;
  do {
    const r: ListObjectsV2CommandOutput = await b2().send(
      new ListObjectsV2Command({
        Bucket: bucketB2(),
        Prefix: "vitrine/",
        ContinuationToken: jeton,
      }),
    );
    for (const o of r.Contents ?? []) {
      if (
        o.Key &&
        !utilisees.has(o.Key) &&
        (o.LastModified?.getTime() ?? Date.now()) < limiteOrphelins
      ) {
        orphelins.push(o.Key);
        bilan.octetsLiberes += o.Size ?? 0;
      }
    }
    jeton = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (jeton);

  await supprimerObjets(orphelins);
  bilan.orphelins = orphelins.length;

  // 5. Inscriptions jamais confirmées (pas de profil, ne peuvent pas se connecter)
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error || !data?.users.length) break;
    for (const u of data.users) {
      if (
        !u.email_confirmed_at &&
        new Date(u.created_at).getTime() < limiteOrphelins
      ) {
        const { error: e } = await db.auth.admin.deleteUser(u.id);
        if (!e) bilan.inscriptionsExpirees++;
        else console.error("[nettoyage] compte", u.id, e.message);
      }
    }
    if (data.users.length < 200) break;
  }

  return bilan;
}
