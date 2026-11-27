/**
 * Règles sur les fichiers acceptés. Utilisable côté client ET serveur.
 */

export const TAILLE_MAX_OCTETS = 500 * 1024 * 1024; // 500 Mo (cahier des charges)
export const TAILLE_MORCEAU_OCTETS = 10 * 1024 * 1024; // morceaux de 10 Mo pour l'envoi découpé
export const SEUIL_MULTIPART_OCTETS = 20 * 1024 * 1024; // au-delà : envoi découpé avec reprise
/** Garde-fou serveur : 100 morceaux de 10 Mo = 1 Go max, même si le navigateur triche. */
export const MORCEAUX_MAX = 100;

export type TypeFichier =
  "plan2d" | "maquette3d" | "carte" | "image" | "presentation" | "document";

export const LIBELLES_TYPE: Record<TypeFichier, string> = {
  plan2d: "Plans 2D",
  maquette3d: "Maquettes 3D",
  carte: "Cartes / SIG",
  image: "Rendus / images",
  presentation: "Présentations",
  document: "Documents",
};

type InfoExtension = {
  type: TypeFichier;
  logiciel: string | null;
  apercuNatif: boolean;
};

export const EXTENSIONS: Record<string, InfoExtension> = {
  // Plans 2D
  dwg: { type: "plan2d", logiciel: "AutoCAD", apercuNatif: false },
  dxf: { type: "plan2d", logiciel: "AutoCAD", apercuNatif: true },
  // Maquettes 3D
  rvt: { type: "maquette3d", logiciel: "Revit", apercuNatif: false },
  skp: { type: "maquette3d", logiciel: "SketchUp", apercuNatif: false },
  "3dm": { type: "maquette3d", logiciel: "Rhino", apercuNatif: true },
  ifc: { type: "maquette3d", logiciel: null, apercuNatif: true },
  glb: { type: "maquette3d", logiciel: null, apercuNatif: true },
  obj: { type: "maquette3d", logiciel: null, apercuNatif: true },
  // Cartes / SIG (shapefile obligatoirement en .zip)
  zip: { type: "carte", logiciel: "QGIS / ArcGIS", apercuNatif: true },
  geojson: { type: "carte", logiciel: "QGIS / ArcGIS", apercuNatif: true },
  kml: { type: "carte", logiciel: "Google Earth", apercuNatif: true },
  // Images et rendus
  jpg: { type: "image", logiciel: null, apercuNatif: true },
  jpeg: { type: "image", logiciel: null, apercuNatif: true },
  png: { type: "image", logiciel: null, apercuNatif: true },
  webp: { type: "image", logiciel: null, apercuNatif: true },
  tif: { type: "image", logiciel: null, apercuNatif: true },
  tiff: { type: "image", logiciel: null, apercuNatif: true },
  // Présentations et documents
  pptx: { type: "presentation", logiciel: "PowerPoint", apercuNatif: false },
  pdf: { type: "document", logiciel: null, apercuNatif: true },
};

export const EXTENSIONS_ACCEPTEES = Object.keys(EXTENSIONS).map((e) => `.${e}`);

export function extensionDe(nom: string): string {
  const i = nom.lastIndexOf(".");
  return i === -1 ? "" : nom.slice(i + 1).toLowerCase();
}

export function infoFichier(nom: string): InfoExtension | null {
  return EXTENSIONS[extensionDe(nom)] ?? null;
}

export function formaterTaille(octets: number): string {
  if (octets < 1024) return `${octets} o`;
  const unites = ["Ko", "Mo", "Go", "To"];
  let v = octets / 1024;
  let i = 0;
  while (v >= 1024 && i < unites.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString("fr-FR", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${unites[i]}`;
}

/** Formats fermés : un export PDF ou image est obligatoire pour l'aperçu. */
export const EXIGE_APERCU = new Set(["dwg", "rvt", "skp", "pptx"]);
/** Formats acceptés comme aperçu d'un format fermé. */
export const FORMATS_APERCU = new Set(["pdf", "jpg", "jpeg", "png", "webp"]);
/** Formats acceptés comme image de couverture (affichables par tous les navigateurs). */
export const FORMATS_COUVERTURE = new Set(["jpg", "jpeg", "png", "webp"]);
/** Fichiers obligatoires dans le .zip d'un shapefile. */
export const SHAPEFILE_OBLIGATOIRES = ["shp", "shx", "dbf"] as const;
export const FICHIERS_MAX_PAR_TRAVAIL = 30;

/** Devine le(s) logiciel(s) à partir des fichiers, ex. « AutoCAD, Revit ». */
export function devinerLogiciel(noms: string[]): string {
  const vus = new Set<string>();
  for (const n of noms) {
    const l = infoFichier(n)?.logiciel;
    if (l) vus.add(l);
  }
  return [...vus].join(", ");
}

export const ANNEES_ETUDE_LISTE = [
  "L1",
  "L2",
  "L3",
  "M1",
  "M2",
  "Autre",
] as const;
