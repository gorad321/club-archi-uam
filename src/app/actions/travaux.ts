"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { prevenirNouveauTravail } from "@/lib/email";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { getProfilCourant } from "@/lib/auth";
import { b2, bucketB2, prefixeEnvois } from "@/lib/b2";
import { createClient } from "@/lib/supabase/server";
import { verifierShapefile } from "@/lib/zip";
import {
  ANNEES_ETUDE_LISTE,
  EXIGE_APERCU,
  extensionDe,
  FICHIERS_MAX_PAR_TRAVAIL,
  FORMATS_APERCU,
  FORMATS_COUVERTURE,
  infoFichier,
  TAILLE_MAX_OCTETS,
} from "@/lib/fichiers";
import {
  estAnneeUniversitaire,
  estCategorieTravail,
  LOGICIEL_OBLIGATOIRE,
} from "@/lib/archives";

export type FichierPropose = {
  cle: string;
  nom: string;
  /** Clé du fichier fermé (DWG, RVT…) dont celui-ci est l'export PDF/image. */
  apercuPour: string | null;
};

export type TravailPropose = {
  categorie: string;
  matiere: string;
  anneeUniversitaire: string;
  titre: string;
  description: string;
  logiciel: string;
  anneeEtude: string;
  coauteurs: string[];
  tags: string[];
  fichiers: FichierPropose[];
  couverture: string | null;
};

export type ResultatProposition =
  { ok: true; id: string } | { ok: false; erreur: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function proposerTravail(
  t: TravailPropose,
): Promise<ResultatProposition> {
  const profil = await getProfilCourant();
  if (!profil)
    return { ok: false, erreur: "Ta session a expiré. Reconnecte-toi." };
  if (profil.role === "externe")
    return {
      ok: false,
      erreur: "Proposer un travail est réservé aux membres UAM.",
    };

  // --- Champs texte
  const titre = String(t.titre ?? "").trim();
  const description = String(t.description ?? "").trim();
  const logiciel = String(t.logiciel ?? "").trim();
  const anneeEtude = String(t.anneeEtude ?? "");
  const coauteurs = (Array.isArray(t.coauteurs) ? t.coauteurs : [])
    .map((c) => String(c).trim())
    .filter(Boolean)
    .slice(0, 10);
  const tags = (Array.isArray(t.tags) ? t.tags : []).filter((x) =>
    UUID.test(String(x)),
  );

  if (titre.length < 3 || titre.length > 150)
    return {
      ok: false,
      erreur: "Le titre doit faire entre 3 et 150 caractères.",
    };
  if (description.length > 5000)
    return {
      ok: false,
      erreur: "La description est trop longue (5 000 caractères max).",
    };
  const categorie = String(t.categorie ?? "projet");
  const matiere = String(t.matiere ?? "").trim().slice(0, 120);
  const anneeUniversitaire = String(t.anneeUniversitaire ?? "");
  if (!estCategorieTravail(categorie))
    return { ok: false, erreur: "Choisis une catégorie." };
  if (categorie === "cours" && profil.role !== "admin")
    return { ok: false, erreur: "Seuls les admins peuvent publier un cours." };
  if (!estAnneeUniversitaire(anneeUniversitaire))
    return { ok: false, erreur: "Choisis l'année universitaire." };
  if (logiciel.length > 120)
    return { ok: false, erreur: "La liste des logiciels est trop longue." };
  if (LOGICIEL_OBLIGATOIRE.has(categorie) && logiciel.length < 2)
    return { ok: false, erreur: "Indique le logiciel utilisé." };
  if (!(ANNEES_ETUDE_LISTE as readonly string[]).includes(anneeEtude))
    return { ok: false, erreur: "Choisis ton année d'étude." };
  if (tags.length === 0)
    return { ok: false, erreur: "Choisis au moins un tag." };

  // --- Fichiers
  const fichiers = Array.isArray(t.fichiers) ? t.fichiers : [];
  if (fichiers.length === 0)
    return { ok: false, erreur: "Ajoute au moins un fichier." };
  if (fichiers.length > FICHIERS_MAX_PAR_TRAVAIL)
    return {
      ok: false,
      erreur: `${FICHIERS_MAX_PAR_TRAVAIL} fichiers maximum par travail.`,
    };

  const prefixe = prefixeEnvois(profil.id);
  const cles = new Set<string>();
  for (const f of fichiers) {
    if (
      typeof f.cle !== "string" ||
      !f.cle.startsWith(prefixe) ||
      f.cle.includes("..")
    )
      return {
        ok: false,
        erreur: "Un des fichiers n'est pas valide. Renvoie-le.",
      };
    if (cles.has(f.cle))
      return { ok: false, erreur: "Un fichier apparaît deux fois." };
    if (!infoFichier(f.cle))
      return { ok: false, erreur: `Format non accepté : ${f.nom}` };
    cles.add(f.cle);
  }

  const parCle = new Map(fichiers.map((f) => [f.cle, f]));
  for (const f of fichiers) {
    if (f.apercuPour) {
      if (!parCle.has(f.apercuPour) || f.apercuPour === f.cle)
        return { ok: false, erreur: `Aperçu mal rattaché : ${f.nom}` };
      if (!FORMATS_APERCU.has(extensionDe(f.cle)))
        return {
          ok: false,
          erreur: `${f.nom} ne peut pas servir d'aperçu (PDF, JPG ou PNG uniquement).`,
        };
      if (!EXIGE_APERCU.has(extensionDe(f.apercuPour)))
        return {
          ok: false,
          erreur: `${f.nom} est rattaché à un fichier qui n'a pas besoin d'aperçu.`,
        };
    }
  }
  for (const f of fichiers) {
    if (
      EXIGE_APERCU.has(extensionDe(f.cle)) &&
      !fichiers.some((a) => a.apercuPour === f.cle)
    )
      return {
        ok: false,
        erreur: `${f.nom} : ajoute un export PDF ou une image de ce fichier et rattache-le comme aperçu.`,
      };
  }

  if (
    !t.couverture ||
    !parCle.has(t.couverture) ||
    !FORMATS_COUVERTURE.has(extensionDe(t.couverture))
  )
    return {
      ok: false,
      erreur: "Choisis une image de couverture (JPG, PNG ou WEBP).",
    };

  // --- Vérification sur Backblaze : le fichier existe, taille réelle, zip complet
  const s3 = b2();
  const Bucket = bucketB2();
  const ids = new Map<string, string>();
  const lignes: Record<string, unknown>[] = [];

  try {
    for (const [ordre, f] of fichiers.entries()) {
      const tete = await s3
        .send(new HeadObjectCommand({ Bucket, Key: f.cle }))
        .catch(() => null);
      if (!tete)
        return {
          ok: false,
          erreur: `${f.nom} n'est pas arrivé sur le stockage. Renvoie-le.`,
        };
      const taille = tete.ContentLength ?? 0;
      if (taille <= 0 || taille > TAILLE_MAX_OCTETS)
        return {
          ok: false,
          erreur: `${f.nom} dépasse la taille maximale (500 Mo).`,
        };

      const ext = extensionDe(f.cle);
      if (ext === "zip") {
        const probleme = await verifierShapefile(f.cle, f.nom, taille);
        if (probleme) return { ok: false, erreur: probleme };
      }

      const id = crypto.randomUUID();
      ids.set(f.cle, id);
      lignes.push({
        id,
        cle_b2: f.cle,
        nom: String(f.nom || f.cle.split("/").pop()).slice(0, 200),
        extension: ext,
        type: infoFichier(f.cle)!.type,
        taille,
        type_mime: tete.ContentType ?? null,
        apercu_pour: null as string | null,
        ordre,
      });
    }
  } catch (e) {
    console.error("[proposerTravail] B2", e);
    return {
      ok: false,
      erreur:
        "Le stockage est momentanément indisponible. Réessaie dans un instant.",
    };
  }

  for (const l of lignes) {
    const f = parCle.get(l.cle_b2 as string)!;
    if (f.apercuPour) l.apercu_pour = ids.get(f.apercuPour)!;
  }

  // --- Enregistrement en une seule opération (tout ou rien)
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("creer_travail", {
    p: {
      titre,
      description,
      logiciel,
      annee_etude: anneeEtude,
      categorie,
      matiere,
      annee_universitaire: anneeUniversitaire,
      coauteurs,
      tags,
      fichiers: lignes,
      couverture_id: ids.get(t.couverture),
    },
  });

  if (error || !data) {
    console.error("[proposerTravail] DB", error);
    return {
      ok: false,
      erreur: "Impossible d'enregistrer le travail. Réessaie.",
    };
  }

  revalidatePath("/mes-travaux");
  // Email aux admins, envoyé après la réponse (l'utilisateur n'attend pas)
  after(() =>
    prevenirNouveauTravail({
      id: data as string,
      titre,
      auteur: profil.nom_complet || profil.email,
      auteurId: profil.id,
    }),
  );
  return { ok: true, id: data as string };
}

/** Vérifie un .zip de shapefile juste après son dépôt (message affiché sous le fichier). */
export async function verifierZipDepose(
  cle: string,
  nom: string,
): Promise<string | null> {
  const profil = await getProfilCourant();
  if (!profil || profil.role === "externe") return null;
  if (
    typeof cle !== "string" ||
    !cle.startsWith(prefixeEnvois(profil.id)) ||
    cle.includes("..")
  )
    return null;
  if (extensionDe(cle) !== "zip") return null;
  try {
    const tete = await b2().send(
      new HeadObjectCommand({ Bucket: bucketB2(), Key: cle }),
    );
    return await verifierShapefile(
      cle,
      String(nom || "Le zip"),
      tete.ContentLength ?? 0,
    );
  } catch {
    return null; // la vérification complète aura lieu à l'envoi du formulaire
  }
}
