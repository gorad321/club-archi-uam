/** Libellés et catégories des actions du journal (côté client et serveur). */

export type LigneJournal = {
  id: number;
  cree_le: string;
  acteur_nom: string | null;
  action: string;
  travail_id: string | null;
  travail_titre: string | null;
  details: Record<string, string | number | null>;
};

export const LIBELLES_ACTION: Record<string, string> = {
  inscription: "s'est inscrit(e)",
  role_change: "a changé un rôle",
  compte_bloque: "a bloqué un compte",
  compte_debloque: "a débloqué un compte",
  travail_propose: "a proposé un travail",
  travail_modifie: "a modifié un travail",
  travail_valide: "a validé un travail",
  travail_refuse: "a refusé un travail",
  travail_remis_en_attente: "a remis un travail en attente",
  travail_corbeille: "a mis un travail à la corbeille",
  travail_restaure: "a restauré un travail",
  fichier_ajoute: "a ajouté un fichier",
  fichier_remplace: "a remplacé un fichier",
  version_restauree: "est revenu(e) à une version précédente",
  fichier_supprime: "a supprimé un fichier",
  fichier_restaure: "a restauré un fichier",
  telechargement: "a téléchargé un fichier",
  ouverture: "a ouvert un aperçu",
  page_modifiee: "a modifié une page de la vitrine",
  bureau_ajout: "a ajouté un membre du bureau",
  bureau_modifie: "a modifié un membre du bureau",
  bureau_retrait: "a retiré un membre du bureau",
  actualite_creee: "a créé un brouillon d'actualité",
  actualite_publiee: "a publié une actualité",
  actualite_depubliee: "a dépublié une actualité",
  actualite_modifiee: "a modifié une actualité",
  actualite_supprimee: "a supprimé une actualité",
  missions_modifiees: "a modifié les missions du club",
  album_cree: "a créé un album photos",
  album_publie: "a publié un album photos",
  album_modifie: "a modifié un album photos",
  album_supprime: "a supprimé un album photos",
  coordonnees_modifiees: "a modifié les coordonnées",
  message_recu: "a reçu un message via la page Contact",
};

export const CATEGORIES: { cle: string; label: string; actions: string[] }[] = [
  { cle: "", label: "Tout", actions: [] },
  {
    cle: "travaux",
    label: "Travaux",
    actions: [
      "travail_propose",
      "travail_modifie",
      "travail_corbeille",
      "travail_restaure",
    ],
  },
  {
    cle: "validation",
    label: "Validation",
    actions: ["travail_valide", "travail_refuse", "travail_remis_en_attente"],
  },
  {
    cle: "fichiers",
    label: "Fichiers",
    actions: [
      "fichier_ajoute",
      "fichier_remplace",
      "version_restauree",
      "fichier_supprime",
      "fichier_restaure",
    ],
  },
  {
    cle: "telechargements",
    label: "Téléchargements",
    actions: ["telechargement", "ouverture"],
  },
  {
    cle: "comptes",
    label: "Comptes",
    actions: ["inscription", "role_change", "compte_bloque", "compte_debloque"],
  },
  {
    cle: "vitrine",
    label: "Vitrine",
    actions: [
      "page_modifiee",
      "bureau_ajout",
      "bureau_modifie",
      "bureau_retrait",
      "actualite_creee",
      "actualite_publiee",
      "actualite_depubliee",
      "actualite_modifiee",
      "actualite_supprimee",
      "missions_modifiees",
      "album_cree",
      "album_publie",
      "album_modifie",
      "album_supprime",
      "coordonnees_modifiees",
      "message_recu",
    ],
  },
];

/** Détail lisible d'une ligne (nom du fichier, compte concerné, motif…). */
export function detailJournal(l: LigneJournal): string | null {
  const d = l.details ?? {};
  if (l.action === "role_change")
    return `${d.compte} : ${d.ancien} → ${d.nouveau}`;
  if (l.action === "compte_bloque" || l.action === "compte_debloque")
    return String(d.compte ?? "");
  if (l.action === "inscription") return `${d.email} (${d.role})`;
  if (l.action === "travail_refuse" && d.motif) return `Motif : ${d.motif}`;
  if (l.action === "travail_modifie" && d.ancien_titre)
    return `Ancien titre : ${d.ancien_titre}`;
  if (l.action === "fichier_remplace" || l.action === "version_restauree")
    return `${d.ancien} → ${d.fichier} (version ${d.version})`;
  if (d.fichier) return String(d.fichier);
  if (d.page) return String(d.page);
  if (l.action === "message_recu") return `${d.nom} : ${d.objet}`;
  if (d.nom) return String(d.nom);
  if (d.actualite) return String(d.actualite);
  if (d.album) return String(d.album);
  return null;
}
