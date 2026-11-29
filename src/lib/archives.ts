/** Archives : catégories des dépôts et années universitaires. Utilisable client ET serveur. */

export const CATEGORIES_TRAVAIL = {
  projet: { label: "Projet", pluriel: "Projets" },
  cours: { label: "Cours", pluriel: "Cours" },
  expose: { label: "Exposé", pluriel: "Exposés" },
  document: { label: "Document", pluriel: "Documents" },
  reference: { label: "Référence", pluriel: "Références" },
} as const;
export type CategorieTravail = keyof typeof CATEGORIES_TRAVAIL;
export const estCategorieTravail = (s: string): s is CategorieTravail =>
  s in CATEGORIES_TRAVAIL;

/** Catégories qu'une personne peut choisir : les cours sont réservés aux admins. */
export function categoriesPermises(estAdmin: boolean): CategorieTravail[] {
  return (Object.keys(CATEGORIES_TRAVAIL) as CategorieTravail[]).filter(
    (c) => c !== "cours" || estAdmin,
  );
}

/** Le logiciel n'est demandé que pour les projets et les exposés. */
export const LOGICIEL_OBLIGATOIRE = new Set<CategorieTravail>([
  "projet",
  "expose",
]);

/** Année universitaire en cours : elle commence en septembre (ex. « 2026-2027 »). */
export function anneeUniversitaireCourante(maintenant = new Date()) {
  const a = maintenant.getFullYear();
  const debut = maintenant.getMonth() >= 8 ? a : a - 1;
  return `${debut}-${debut + 1}`;
}

/** Les années universitaires proposées, de la plus récente à 2015-2016. */
export function anneesUniversitaires(maintenant = new Date()) {
  const debut = Number(anneeUniversitaireCourante(maintenant).slice(0, 4));
  const liste: string[] = [];
  for (let a = debut; a >= 2015; a--) liste.push(`${a}-${a + 1}`);
  return liste;
}

export const ANNEE_UNIVERSITAIRE = /^(\d{4})-(\d{4})$/;
export function estAnneeUniversitaire(s: string) {
  const m = ANNEE_UNIVERSITAIRE.exec(s);
  return !!m && Number(m[2]) === Number(m[1]) + 1;
}
