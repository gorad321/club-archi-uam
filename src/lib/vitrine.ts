/** Vitrine de la communauté : pages modifiables, bureau, missions, actualités, albums, contact. Utilisable client ET serveur. */

export const NOM_SITE = "Communauté d'Architecture";
export const NOM_SITE_COMPLET = "Communauté d'Architecture de l'UAM";

export const PAGES_VITRINE = {
  accueil: { chemin: "/", label: "Accueil : texte de bienvenue" },
  "le-club": { chemin: "/le-club", label: "Le club : qui sommes-nous" },
  histoire: { chemin: "/le-club", label: "Le club : notre histoire" },
  contact: { chemin: "/contact", label: "Contact : introduction" },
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

/** Pôles du bureau, dans l'ordre d'affichage. */
export const POLES = {
  direction: {
    nom: "Pôle direction",
    sousTitre: "Présidence · Secrétariat · Trésorerie",
  },
  image: {
    nom: "Pôle image & cohésion",
    sousTitre: "Communication · Relations · Ambassadeurs",
  },
  projets: {
    nom: "Pôle projets & vie du département",
    sousTitre: "Formation · Projets · Logistique · Archives",
  },
  accompagnement: {
    nom: "Accompagnement institutionnel",
    sousTitre: "Enseignants référents",
  },
} as const;
export type Pole = keyof typeof POLES;
export const estPole = (s: string): s is Pole => s in POLES;

export type MembreBureau = {
  id: string;
  nom: string;
  poste: string;
  promo: string | null;
  photo_cle: string | null;
  pole: Pole;
  ordre: number;
};
export const COLONNES_BUREAU = "id, nom, poste, promo, photo_cle, pole, ordre";

/** Icônes possibles pour les missions et engagements. */
export const ICONES_MISSION = {
  personnes: "Personnes",
  ampoule: "Ampoule",
  diplome: "Diplôme",
  globe: "Globe",
  compas: "Compas",
  livre: "Livre",
  coeur: "Cœur",
  etoile: "Étoile",
} as const;
export type IconeMission = keyof typeof ICONES_MISSION;
export const estIconeMission = (s: string): s is IconeMission =>
  s in ICONES_MISSION;

export type Mission = {
  id: string;
  titre: string;
  texte: string;
  icone: IconeMission;
  ordre: number;
};

/** Catégories des actualités (libellé court pour les filtres, long pour les fiches). */
export const CATEGORIES_ACTUALITE = {
  activites: {
    court: "Activités",
    long: "Activités du club",
    aide: "Journées d'intégration, réunions, sorties pédagogiques, excursions, expositions et activités organisées par le bureau.",
  },
  conferences: {
    court: "Conférences",
    long: "Conférences et rencontres",
    aide: "Conférences, tables rondes, rencontres avec des architectes, professionnels et anciens étudiants.",
  },
  formations: {
    court: "Formations",
    long: "Formations et ateliers",
    aide: "Initiations à AutoCAD, SketchUp, Twinmotion, ateliers de maquettes, dessin et perfectionnement technique.",
  },
  expositions: {
    court: "Expositions",
    long: "Expositions et concours",
    aide: "Expositions de projets étudiants, concours d'architecture, appels à projets et participations du club.",
  },
  annonces: {
    court: "Annonces",
    long: "Annonces importantes",
    aide: "Inscriptions, réunions, changements de programme, appels à candidatures et dates à retenir.",
  },
  opportunites: {
    court: "Opportunités",
    long: "Opportunités et ressources",
    aide: "Liens utiles, stages, bourses, formations externes, événements professionnels et ressources pour les étudiants.",
  },
} as const;
export type CategorieActualite = keyof typeof CATEGORIES_ACTUALITE;
export const estCategorieActualite = (s: string): s is CategorieActualite =>
  s in CATEGORIES_ACTUALITE;

export type Actualite = {
  id: string;
  titre: string;
  resume: string | null;
  contenu: string;
  date_evenement: string | null;
  lieu: string | null;
  image_cle: string | null;
  categorie: CategorieActualite;
  horaire: string | null;
  lien: string | null;
  album_id: string | null;
  publie: boolean;
  publie_le: string | null;
  created_at: string;
  updated_at: string;
};

export const COLONNES_ACTUALITE =
  "id, titre, resume, contenu, date_evenement, lieu, image_cle, categorie, horaire, lien, album_id, publie, publie_le, created_at, updated_at";

export type Album = {
  id: string;
  titre: string;
  description: string | null;
  date_album: string | null;
  publie: boolean;
  created_at: string;
};
export const COLONNES_ALBUM =
  "id, titre, description, date_album, publie, created_at";

export type PhotoAlbum = {
  id: string;
  album_id: string;
  image_cle: string;
  legende: string | null;
  ordre: number;
};

export type Coordonnees = {
  telephone: string | null;
  email: string | null;
  localisation: string | null;
};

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

export function formaterDateCourte(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", {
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
