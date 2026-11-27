/** Vitrine du club : pages modifiables, bureau, actualités. Utilisable client ET serveur. */

export const PAGES_VITRINE = {
  "le-club": { chemin: "/le-club", label: "Le club" },
  contact: { chemin: "/contact", label: "Contact" },
  "comment-contribuer": { chemin: "/contribuer", label: "Comment contribuer" },
  reglement: { chemin: "/reglement", label: "Règlement" },
} as const;
export type SlugPage = keyof typeof PAGES_VITRINE;
export const estSlugPage = (s: string): s is SlugPage => s in PAGES_VITRINE;

export type PageVitrine = {
  slug: SlugPage;
  titre: string;
  contenu: string;
  maj_le: string;
};

export type MembreBureau = {
  id: string;
  nom: string;
  poste: string;
  promo: string | null;
  photo_cle: string | null;
  ordre: number;
};

export type Actualite = {
  id: string;
  titre: string;
  resume: string | null;
  contenu: string;
  date_evenement: string | null;
  lieu: string | null;
  image_cle: string | null;
  publie: boolean;
  publie_le: string | null;
  created_at: string;
  updated_at: string;
};

export const COLONNES_ACTUALITE =
  "id, titre, resume, contenu, date_evenement, lieu, image_cle, publie, publie_le, created_at, updated_at";

/** Images de la vitrine : stockées dans Backblaze sous vitrine/<uuid>.webp */
export const CLE_IMAGE_VITRINE =
  /^vitrine\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

export function urlImageVitrine(cle: string | null, largeur?: number) {
  if (!cle) return null;
  const nom = cle.replace(/^vitrine\//, "");
  return `/api/vitrine/${nom}${largeur ? `?l=${largeur}` : ""}`;
}

export function formaterDateEvenement(d: string | null) {
  if (!d) return null;
  return new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Un événement est « à venir » s'il a lieu aujourd'hui ou plus tard. */
export function estAVenir(d: string | null) {
  if (!d) return false;
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  return new Date(`${d}T12:00:00`) >= aujourdhui;
}
