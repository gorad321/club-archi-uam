"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { prevenirModification } from "@/lib/email";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import type { PostgrestError } from "@supabase/supabase-js";
import { getProfilCourant } from "@/lib/auth";
import { b2, bucketB2 } from "@/lib/b2";
import { createClient } from "@/lib/supabase/server";
import { verifierFichierEnvoye } from "@/lib/verification";
import {
  ANNEES_ETUDE_LISTE,
  EXIGE_APERCU,
  extensionDe,
  FICHIERS_MAX_PAR_TRAVAIL,
  FORMATS_APERCU,
  infoFichier,
} from "@/lib/fichiers";
import {
  estAnneeUniversitaire,
  estCategorieTravail,
  LOGICIEL_OBLIGATOIRE,
} from "@/lib/archives";

/**
 * Gestion d'un travail existant par son auteur (ou un admin) : infos, fichiers,
 * versions, corbeille. Les règles fines sont appliquées par la base (fonctions contrôlées).
 */

export type Resultat = { ok: true } | { ok: false; erreur: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Les messages levés par nos fonctions SQL (code P0001) sont déjà en français et destinés à l'utilisateur. */
function erreurBase(e: PostgrestError | null, defaut: string): Resultat {
  if (!e) return { ok: true };
  return { ok: false, erreur: e.code === "P0001" ? e.message : defaut };
}

/** Prévient les admins quand un auteur (non admin) modifie son travail. */
async function prevenir(travailId: string, quoi: string) {
  const profil = await getProfilCourant();
  if (!profil || profil.role === "admin") return;
  after(() =>
    prevenirModification({ id: travailId, auteurId: profil.id, quoi }),
  );
}

function rafraichir(travailId: string) {
  revalidatePath(`/travaux/${travailId}`);
  revalidatePath(`/travaux/${travailId}/modifier`);
  revalidatePath("/mes-travaux");
  revalidatePath("/archives");
  revalidatePath("/admin", "layout");
}

async function supprimerDeB2(cle: string | null | undefined) {
  if (!cle) return;
  await b2()
    .send(new DeleteObjectCommand({ Bucket: bucketB2(), Key: cle }))
    .catch((e) => console.error("[gestion] suppression B2", cle, e));
}

async function contexte() {
  const profil = await getProfilCourant();
  if (!profil) return null;
  return { profil, supabase: await createClient() };
}

// ---------------------------------------------------------------- Informations

export type InfosTravail = {
  categorie: string;
  matiere: string;
  anneeUniversitaire: string;
  titre: string;
  description: string;
  logiciel: string;
  anneeEtude: string;
  coauteurs: string[];
  tags: string[];
  couvertureId: string | null;
};

export async function modifierInfosTravail(
  travailId: string,
  i: InfosTravail,
): Promise<Resultat> {
  const ctx = await contexte();
  if (!ctx || !UUID.test(travailId))
    return { ok: false, erreur: "Session expirée. Reconnecte-toi." };

  const titre = String(i.titre ?? "").trim();
  const description = String(i.description ?? "").trim();
  const logiciel = String(i.logiciel ?? "").trim();
  const coauteurs = (i.coauteurs ?? [])
    .map((c) => String(c).trim())
    .filter(Boolean)
    .slice(0, 10);
  const tags = (i.tags ?? []).filter((t) => UUID.test(String(t)));

  if (titre.length < 3 || titre.length > 150)
    return {
      ok: false,
      erreur: "Le titre doit faire entre 3 et 150 caractères.",
    };
  if (description.length > 5000)
    return {
      ok: false,
      erreur: "Description trop longue (5 000 caractères max).",
    };
  const categorie = String(i.categorie ?? "projet");
  const matiere = String(i.matiere ?? "").trim().slice(0, 120);
  const anneeUniversitaire = String(i.anneeUniversitaire ?? "");
  if (!estCategorieTravail(categorie))
    return { ok: false, erreur: "Choisis une catégorie." };
  if (anneeUniversitaire && !estAnneeUniversitaire(anneeUniversitaire))
    return { ok: false, erreur: "Année universitaire invalide." };
  if (logiciel.length > 120)
    return { ok: false, erreur: "La liste des logiciels est trop longue." };
  if (LOGICIEL_OBLIGATOIRE.has(categorie) && logiciel.length < 2)
    return { ok: false, erreur: "Indique le logiciel utilisé." };
  if (!(ANNEES_ETUDE_LISTE as readonly string[]).includes(i.anneeEtude))
    return { ok: false, erreur: "Choisis le niveau." };
  if (tags.length === 0)
    return { ok: false, erreur: "Choisis au moins un tag." };
  if (!i.couvertureId || !UUID.test(i.couvertureId))
    return { ok: false, erreur: "Choisis une image de couverture." };

  const { supabase } = ctx;
  const { data, error } = await supabase
    .from("travaux")
    .update({
      titre,
      description: description || null,
      logiciel,
      annee_etude: i.anneeEtude,
      categorie,
      matiere: matiere || null,
      annee_universitaire: anneeUniversitaire || null,
      coauteurs,
      couverture_id: i.couvertureId,
    })
    .eq("id", travailId)
    .select("id");
  if (error)
    return erreurBase(error, "Impossible d'enregistrer les modifications.");
  if (!data?.length)
    return { ok: false, erreur: "Tu ne peux pas modifier ce travail." };

  // Tags : on remplace la liste
  const { error: e1 } = await supabase
    .from("travail_tags")
    .delete()
    .eq("travail_id", travailId);
  if (e1) return erreurBase(e1, "Impossible de mettre à jour les tags.");
  const { error: e2 } = await supabase
    .from("travail_tags")
    .insert(tags.map((tag_id) => ({ travail_id: travailId, tag_id })));
  if (e2) return erreurBase(e2, "Impossible de mettre à jour les tags.");

  await prevenir(travailId, "informations mises à jour");
  rafraichir(travailId);
  return { ok: true };
}

// ---------------------------------------------------------------- Fichiers

export async function ajouterFichiers(
  travailId: string,
  fichiers: { cle: string; nom: string; apercuPour: string | null }[],
): Promise<Resultat> {
  const ctx = await contexte();
  if (!ctx || !UUID.test(travailId))
    return { ok: false, erreur: "Session expirée. Reconnecte-toi." };
  const { profil, supabase } = ctx;

  const { data: existants } = await supabase
    .from("fichiers")
    .select("id, extension, ordre")
    .eq("travail_id", travailId)
    .is("supprime_le", null);
  const liste = existants ?? [];
  if (liste.length + fichiers.length > FICHIERS_MAX_PAR_TRAVAIL)
    return {
      ok: false,
      erreur: `${FICHIERS_MAX_PAR_TRAVAIL} fichiers maximum par travail.`,
    };

  let ordre = Math.max(-1, ...liste.map((f) => f.ordre as number)) + 1;
  const lignes = [];
  for (const f of fichiers) {
    const v = await verifierFichierEnvoye(profil.id, f.cle, f.nom);
    if (!v.ok) return v;
    const ext = extensionDe(f.cle);
    if (f.apercuPour) {
      const source = liste.find((x) => x.id === f.apercuPour);
      if (
        !source ||
        !FORMATS_APERCU.has(ext) ||
        !EXIGE_APERCU.has(source.extension as string)
      )
        return {
          ok: false,
          erreur: `${f.nom} ne peut pas servir d'aperçu à ce fichier.`,
        };
    }
    lignes.push({
      travail_id: travailId,
      cle_b2: f.cle,
      nom: String(f.nom).slice(0, 200),
      extension: ext,
      type: infoFichier(f.cle)!.type,
      taille: v.fichier.taille,
      type_mime: v.fichier.typeMime,
      apercu_pour: f.apercuPour,
      ordre: ordre++,
    });
  }

  const { error } = await supabase.from("fichiers").insert(lignes);
  if (error) return erreurBase(error, "Impossible d'ajouter les fichiers.");
  await prevenir(
    travailId,
    `fichier ajouté (${fichiers.map((f) => f.nom).join(", ")})`,
  );
  rafraichir(travailId);
  return { ok: true };
}

export async function remplacerFichier(
  fichierId: string,
  cle: string,
  nom: string,
): Promise<Resultat> {
  const ctx = await contexte();
  if (!ctx || !UUID.test(fichierId))
    return { ok: false, erreur: "Session expirée. Reconnecte-toi." };
  const v = await verifierFichierEnvoye(ctx.profil.id, cle, nom);
  if (!v.ok) return v;

  const { data, error } = await ctx.supabase.rpc("remplacer_fichier", {
    p_fichier: fichierId,
    p_cle: cle,
    p_nom: nom,
    p_taille: v.fichier.taille,
    p_type_mime: v.fichier.typeMime,
  });
  if (error) return erreurBase(error, "Impossible de remplacer le fichier.");
  await supprimerDeB2(data as string | null); // l'avant-dernière version n'est plus gardée
  const travailId = await travailDuFichier(fichierId);
  if (travailId) {
    await prevenir(travailId, `nouvelle version de fichier (${nom})`);
    rafraichir(travailId);
  }
  return { ok: true };
}

async function travailDuFichier(fichierId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("fichiers")
    .select("travail_id")
    .eq("id", fichierId)
    .maybeSingle();
  return (data?.travail_id as string | undefined) ?? null;
}

async function appelSimple(
  fn: string,
  args: Record<string, string>,
  idFichierOuTravail: { fichier?: string; travail?: string },
  defaut: string,
) {
  const ctx = await contexte();
  if (!ctx)
    return { ok: false as const, erreur: "Session expirée. Reconnecte-toi." };
  if (Object.values(args).some((a) => !UUID.test(a)))
    return { ok: false as const, erreur: "Élément introuvable." };
  const { error } = await ctx.supabase.rpc(fn, args);
  if (error) return erreurBase(error, defaut);
  const travailId =
    idFichierOuTravail.travail ??
    (idFichierOuTravail.fichier
      ? await travailDuFichier(idFichierOuTravail.fichier)
      : null);
  if (travailId) {
    const quoi: Record<string, string> = {
      restaurer_version_fichier: "retour à une version précédente",
      supprimer_fichier: "fichier supprimé",
      restaurer_fichier: "fichier restauré",
      corbeille_travail: "travail mis à la corbeille",
      restaurer_travail: "travail restauré",
    };
    if (quoi[fn]) await prevenir(travailId, quoi[fn]);
    rafraichir(travailId);
  }
  return { ok: true as const };
}

export async function restaurerVersion(fichierId: string): Promise<Resultat> {
  return appelSimple(
    "restaurer_version_fichier",
    { p_fichier: fichierId },
    { fichier: fichierId },
    "Impossible de restaurer la version.",
  );
}

export async function supprimerFichier(fichierId: string): Promise<Resultat> {
  return appelSimple(
    "supprimer_fichier",
    { p_fichier: fichierId },
    { fichier: fichierId },
    "Impossible de supprimer le fichier.",
  );
}

export async function restaurerFichier(fichierId: string): Promise<Resultat> {
  return appelSimple(
    "restaurer_fichier",
    { p_fichier: fichierId },
    { fichier: fichierId },
    "Impossible de restaurer le fichier.",
  );
}

export async function rattacherApercu(
  fichierId: string,
  sourceId: string | null,
): Promise<Resultat> {
  const ctx = await contexte();
  if (!ctx || !UUID.test(fichierId) || (sourceId && !UUID.test(sourceId)))
    return { ok: false, erreur: "Élément introuvable." };
  const { data, error } = await ctx.supabase
    .from("fichiers")
    .update({ apercu_pour: sourceId })
    .eq("id", fichierId)
    .select("travail_id");
  if (error) return erreurBase(error, "Impossible de rattacher l'aperçu.");
  if (data?.[0]) rafraichir(data[0].travail_id as string);
  return { ok: true };
}

// ---------------------------------------------------------------- Corbeille

export async function mettreTravailCorbeille(
  travailId: string,
): Promise<Resultat> {
  return appelSimple(
    "corbeille_travail",
    { p_travail: travailId },
    { travail: travailId },
    "Impossible de mettre ce travail à la corbeille.",
  );
}

export async function restaurerTravail(travailId: string): Promise<Resultat> {
  return appelSimple(
    "restaurer_travail",
    { p_travail: travailId },
    { travail: travailId },
    "Impossible de restaurer ce travail.",
  );
}
