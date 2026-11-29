import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  ANNEES_ETUDE_LISTE,
  LIBELLES_TYPE,
  type TypeFichier,
} from "@/lib/fichiers";
import { estCategorieTravail, type CategorieTravail } from "@/lib/archives";

export type CarteTravailDonnees = {
  id: string;
  titre: string;
  auteur_nom: string;
  annee_etude: string;
  logiciel: string;
  categorie: CategorieTravail;
  matiere: string | null;
  annee_universitaire: string | null;
  valide_le: string | null;
  updated_at: string;
  tags: string[];
  types: TypeFichier[];
};

export type FiltresGalerie = {
  q: string;
  categorie: CategorieTravail | null;
  type: TypeFichier | null;
  annee: string | null;
  logiciel: string | null;
  tag: string | null;
  page: number;
};

export const PAR_PAGE = 24;

export const LOGICIELS_FILTRE = [
  "AutoCAD",
  "Revit",
  "SketchUp",
  "Rhino",
  "ArchiCAD",
  "QGIS",
  "ArcGIS",
  "PowerPoint",
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lit et nettoie les filtres de l'URL. */
export function lireFiltres(
  sp: Record<string, string | string[] | undefined>,
): FiltresGalerie {
  const s = (k: string) =>
    typeof sp[k] === "string" ? (sp[k] as string).trim() : "";
  const type = s("type") as TypeFichier;
  return {
    q: s("q").slice(0, 80),
    categorie: estCategorieTravail(s("categorie"))
      ? (s("categorie") as CategorieTravail)
      : null,
    type: type in LIBELLES_TYPE ? type : null,
    annee: (ANNEES_ETUDE_LISTE as readonly string[]).includes(s("annee"))
      ? s("annee")
      : null,
    logiciel: LOGICIELS_FILTRE.includes(s("logiciel")) ? s("logiciel") : null,
    tag: UUID.test(s("tag")) ? s("tag") : null,
    page: Math.max(1, Math.min(500, Number(s("page")) || 1)),
  };
}

type LigneBrute = {
  id: string;
  titre: string;
  auteur_nom: string;
  annee_etude: string;
  logiciel: string;
  categorie: CategorieTravail;
  matiere: string | null;
  annee_universitaire: string | null;
  valide_le: string | null;
  updated_at: string;
  travail_tags: { tags: { nom: string } | null }[];
  fichiers: { type: TypeFichier }[];
};

const COLONNES =
  "id, titre, auteur_nom, annee_etude, logiciel, categorie, matiere, annee_universitaire, valide_le, updated_at, travail_tags(tags(nom)), fichiers!fichiers_travail_id_fkey(type)";

export function versCarte(t: LigneBrute): CarteTravailDonnees {
  return {
    id: t.id,
    titre: t.titre,
    auteur_nom: t.auteur_nom,
    annee_etude: t.annee_etude,
    logiciel: t.logiciel,
    categorie: t.categorie,
    matiere: t.matiere,
    annee_universitaire: t.annee_universitaire,
    valide_le: t.valide_le,
    updated_at: t.updated_at,
    tags: t.travail_tags
      .map((x) => x.tags?.nom)
      .filter((n): n is string => !!n),
    types: [...new Set(t.fichiers.map((f) => f.type))],
  };
}

/** Travaux validés, filtrés, triés du plus récent au plus ancien. */
export async function chercherTravaux(f: FiltresGalerie) {
  const supabase = await createClient();

  // Filtres « contient au moins un fichier de ce type » / « a ce tag » : on récupère d'abord les ids
  const restrictions: string[][] = [];
  if (f.type) {
    const { data } = await supabase
      .from("fichiers")
      .select("travail_id")
      .eq("type", f.type)
      .limit(5000);
    restrictions.push([
      ...new Set((data ?? []).map((x) => x.travail_id as string)),
    ]);
  }
  if (f.tag) {
    const { data } = await supabase
      .from("travail_tags")
      .select("travail_id")
      .eq("tag_id", f.tag)
      .limit(5000);
    restrictions.push((data ?? []).map((x) => x.travail_id as string));
  }

  let ids: string[] | null = null;
  for (const r of restrictions)
    ids = ids === null ? r : ids.filter((x) => r.includes(x));
  if (ids !== null && ids.length === 0)
    return { travaux: [] as CarteTravailDonnees[], total: 0 };

  // Recherche : dans le titre, ou dans les tags
  let idsRecherche: string[] | null = null;
  if (f.q) {
    const motif = `%${f.q.replace(/[%_,()]/g, " ")}%`;
    const { data: tags } = await supabase
      .from("tags")
      .select("id")
      .ilike("nom", motif);
    const tagIds = (tags ?? []).map((t) => t.id as string);
    if (tagIds.length) {
      const { data } = await supabase
        .from("travail_tags")
        .select("travail_id")
        .in("tag_id", tagIds)
        .limit(5000);
      idsRecherche = (data ?? []).map((x) => x.travail_id as string);
    } else idsRecherche = [];
  }

  let requete = supabase
    .from("travaux")
    .select(COLONNES, { count: "exact" })
    .eq("statut", "valide")
    .order("valide_le", { ascending: false, nullsFirst: false })
    .range((f.page - 1) * PAR_PAGE, f.page * PAR_PAGE - 1);

  if (ids !== null) requete = requete.in("id", ids);
  if (f.categorie) requete = requete.eq("categorie", f.categorie);
  if (f.annee) requete = requete.eq("annee_etude", f.annee);
  if (f.logiciel) requete = requete.ilike("logiciel", `%${f.logiciel}%`);
  if (f.q) {
    const motif = `%${f.q.replace(/[%_,()]/g, " ")}%`;
    // Recherche dans le titre, la matière et les tags
    requete =
      idsRecherche && idsRecherche.length
        ? requete.or(
            `titre.ilike.${motif},matiere.ilike.${motif},id.in.(${idsRecherche.join(",")})`,
          )
        : requete.or(`titre.ilike.${motif},matiere.ilike.${motif}`);
  }

  const { data, count } = await requete;
  return {
    travaux: ((data ?? []) as unknown as LigneBrute[]).map(versCarte),
    total: count ?? 0,
  };
}

export async function travauxRecents(n = 6) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("travaux")
    .select(COLONNES)
    .eq("statut", "valide")
    .order("valide_le", { ascending: false, nullsFirst: false })
    .limit(n);
  return ((data ?? []) as unknown as LigneBrute[]).map(versCarte);
}

/** Ids des travaux mis en favoris par la personne connectée. */
export async function mesFavorisIds(profilId: string | null) {
  if (!profilId) return new Set<string>();
  const supabase = await createClient();
  const { data } = await supabase
    .from("favoris")
    .select("travail_id")
    .eq("profil_id", profilId);
  return new Set((data ?? []).map((x) => x.travail_id as string));
}

export { COLONNES as COLONNES_CARTE };
export type { LigneBrute };
