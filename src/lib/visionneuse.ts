/**
 * Quels fichiers s'affichent dans la visionneuse du site, et avec quel outil.
 * Utilisable côté client ET serveur.
 */
import { FORMATS_APERCU } from "./fichiers";

export type TypeVisionneuse = "image" | "pdf" | "3d" | "dxf" | "carte";

const PAR_EXTENSION: Record<string, TypeVisionneuse> = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  webp: "image",
  pdf: "pdf",
  glb: "3d",
  obj: "3d",
  "3dm": "3d",
  ifc: "3d",
  dxf: "dxf",
  dwg: "dxf", // converti en DXF dans le navigateur (LibreDWG)
  zip: "carte",
  geojson: "carte",
  kml: "carte",
};

export function typeVisionneuse(extension: string): TypeVisionneuse | null {
  return PAR_EXTENSION[extension.toLowerCase()] ?? null;
}

/**
 * Peut-on afficher ce fichier dans le site pour ce rôle ?
 * Comptes externes : seulement les aperçus (PDF, images) ; les plans, maquettes
 * et cartes sources restent réservés aux membres, même en simple consultation.
 */
export function peutVisionner(extension: string, estMembre: boolean): boolean {
  if (!typeVisionneuse(extension)) return false;
  return estMembre || FORMATS_APERCU.has(extension.toLowerCase());
}

/** Au-delà, l'affichage dans le navigateur peut être lent : on prévient avant de charger. */
export const SEUIL_LOURD_OCTETS = 150 * 1024 * 1024;

export const LIBELLES_VISIONNEUSE: Record<TypeVisionneuse, string> = {
  image: "Image",
  pdf: "Document PDF",
  "3d": "Maquette 3D",
  dxf: "Plan 2D",
  carte: "Carte",
};
