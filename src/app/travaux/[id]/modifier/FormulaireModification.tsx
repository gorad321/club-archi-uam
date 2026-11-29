"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ajouterFichiers,
  mettreTravailCorbeille,
  modifierInfosTravail,
  rattacherApercu,
  remplacerFichier,
  restaurerFichier,
  restaurerVersion,
  supprimerFichier,
  type Resultat,
} from "@/app/actions/gestion";
import { EnvoiFichiers, type FichierEnvoye } from "@/components/EnvoiFichiers";
import { Bouton, Champ, ChampSelect, Message } from "@/components/ui";
import {
  ANNEES_ETUDE_LISTE,
  EXIGE_APERCU,
  FORMATS_APERCU,
  FORMATS_COUVERTURE,
  formaterTaille,
  LIBELLES_TYPE,
  type TypeFichier,
} from "@/lib/fichiers";
import {
  anneesUniversitaires,
  categoriesPermises,
  CATEGORIES_TRAVAIL,
  LOGICIEL_OBLIGATOIRE,
  type CategorieTravail,
} from "@/lib/archives";

export type FichierExistant = {
  id: string;
  nom: string;
  extension: string;
  type: string;
  taille: number;
  apercuPour: string | null;
  version: number;
  aVersionPrecedente: boolean;
  supprimeLe: string | null;
};

export type DonneesModification = {
  id: string;
  titre: string;
  description: string;
  logiciel: string;
  anneeEtude: string;
  categorie: CategorieTravail;
  matiere: string;
  anneeUniversitaire: string;
  estAdmin: boolean;
  coauteurs: string;
  tags: string[];
  couvertureId: string | null;
  statut: string;
  fichiers: FichierExistant[];
};

const JOURS_CORBEILLE = 10;

function joursRestants(supprimeLe: string) {
  const fin = new Date(supprimeLe).getTime() + JOURS_CORBEILLE * 86_400_000;
  return Math.max(0, Math.ceil((fin - Date.now()) / 86_400_000));
}

export function FormulaireModification({
  donnees,
  tags,
}: {
  donnees: DonneesModification;
  tags: { id: string; nom: string }[];
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [message, setMessage] = useState<{
    type: "erreur" | "succes";
    texte: string;
  } | null>(null);
  const [remplacement, setRemplacement] = useState<FichierExistant | null>(
    null,
  );
  const [confirmerCorbeille, setConfirmerCorbeille] = useState(false);

  const [categorie, setCategorie] = useState<CategorieTravail>(
    donnees.categorie,
  );
  const [matiere, setMatiere] = useState(donnees.matiere);
  const [anneeUniversitaire, setAnneeUniversitaire] = useState(
    donnees.anneeUniversitaire,
  );
  // Un cours placé par un admin reste affiché, même pour son auteur
  const categories = [
    ...new Set([...categoriesPermises(donnees.estAdmin), donnees.categorie]),
  ].sort(
    (a, b) =>
      Object.keys(CATEGORIES_TRAVAIL).indexOf(a) -
      Object.keys(CATEGORIES_TRAVAIL).indexOf(b),
  );
  const [titre, setTitre] = useState(donnees.titre);
  const [description, setDescription] = useState(donnees.description);
  const [logiciel, setLogiciel] = useState(donnees.logiciel);
  const [annee, setAnnee] = useState(donnees.anneeEtude);
  const [coauteurs, setCoauteurs] = useState(donnees.coauteurs);
  const [tagsChoisis, setTagsChoisis] = useState<string[]>(donnees.tags);
  const [couverture, setCouverture] = useState<string | null>(
    donnees.couvertureId,
  );

  const actifs = donnees.fichiers.filter((f) => !f.supprimeLe);
  const supprimes = donnees.fichiers.filter((f) => f.supprimeLe);
  const fermes = actifs.filter((f) => EXIGE_APERCU.has(f.extension));
  const images = actifs.filter((f) => FORMATS_COUVERTURE.has(f.extension));
  const sansApercu = fermes.filter(
    (f) => !actifs.some((a) => a.apercuPour === f.id),
  );

  function executer(action: () => Promise<Resultat>, succes: string) {
    setMessage(null);
    demarrer(async () => {
      const r = await action();
      if (r.ok) {
        setMessage({ type: "succes", texte: succes });
        router.refresh();
      } else setMessage({ type: "erreur", texte: r.erreur });
    });
  }

  function enregistrerInfos(e: React.FormEvent) {
    e.preventDefault();
    executer(
      () =>
        modifierInfosTravail(donnees.id, {
          categorie,
          matiere,
          anneeUniversitaire,
          titre,
          description,
          logiciel,
          anneeEtude: annee,
          coauteurs: coauteurs
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
          tags: tagsChoisis,
          couvertureId: couverture,
        }),
      "Informations enregistrées.",
    );
  }

  // Nouveaux fichiers : ajoutés au travail dès leur arrivée sur le stockage
  function surNouveauFichier(f: FichierEnvoye) {
    executer(
      () =>
        ajouterFichiers(donnees.id, [
          { cle: f.cle, nom: f.nom, apercuPour: null },
        ]),
      `${f.nom} ajouté.`,
    );
  }

  function surNouvelleVersion(f: FichierEnvoye) {
    const cible = remplacement;
    if (!cible) return;
    setRemplacement(null);
    executer(
      () => remplacerFichier(cible.id, f.cle, f.nom),
      `${cible.nom} remplacé par ${f.nom}. L'ancienne version est gardée.`,
    );
  }

  return (
    <div className="space-y-14">
      {message && (
        <div className="sticky top-20 z-20">
          <Message type={message.type}>{message.texte}</Message>
        </div>
      )}

      {/* ---------------- Informations ---------------- */}
      <form onSubmit={enregistrerInfos} className="grid gap-10 lg:grid-cols-2">
        <section className="space-y-5">
          <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            Informations
          </h2>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-neutral-800">
              Catégorie
            </legend>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategorie(c)}
                  aria-pressed={categorie === c}
                  className={`border px-3 py-1.5 text-sm transition ${
                    categorie === c
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 hover:border-neutral-900"
                  }`}
                >
                  {CATEGORIES_TRAVAIL[c].label}
                </button>
              ))}
            </div>
          </fieldset>
          <Champ
            label="Titre"
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
            required
            minLength={3}
            maxLength={150}
          />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-800">
              Description{" "}
              <span className="font-normal text-neutral-500">(facultatif)</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={5000}
              rows={4}
              className="w-full border border-neutral-300 px-3 py-2.5 text-[15px] outline-none focus:border-neutral-900"
            />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <Champ
              label="Matière (facultatif)"
              value={matiere}
              onChange={(e) => setMatiere(e.target.value)}
              maxLength={120}
            />
            <ChampSelect
              label="Année universitaire"
              value={anneeUniversitaire}
              onChange={(e) => setAnneeUniversitaire(e.target.value)}
            >
              <option value="">Non précisée</option>
              {anneesUniversitaires().map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </ChampSelect>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Champ
              label={
                LOGICIEL_OBLIGATOIRE.has(categorie)
                  ? "Logiciel(s)"
                  : "Logiciel(s) (facultatif)"
              }
              value={logiciel}
              onChange={(e) => setLogiciel(e.target.value)}
              required={LOGICIEL_OBLIGATOIRE.has(categorie)}
              maxLength={120}
            />
            <ChampSelect
              label="Niveau"
              value={annee}
              onChange={(e) => setAnnee(e.target.value)}
              required
            >
              {ANNEES_ETUDE_LISTE.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </ChampSelect>
          </div>
          <Champ
            label="Co-auteurs"
            value={coauteurs}
            onChange={(e) => setCoauteurs(e.target.value)}
            placeholder="Séparés par des virgules"
          />
        </section>

        <section className="space-y-5">
          <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            Tags et couverture
          </h2>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => {
              const actif = tagsChoisis.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={actif}
                  onClick={() =>
                    setTagsChoisis((l) =>
                      actif ? l.filter((x) => x !== t.id) : [...l, t.id],
                    )
                  }
                  className={`border px-3 py-1.5 text-sm ${actif ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 hover:border-neutral-900"}`}
                >
                  {t.nom}
                </button>
              );
            })}
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-neutral-800">
              Image de couverture
            </legend>
            {images.length === 0 ? (
              <p className="text-sm text-amber-700">
                Ajoute une image (JPG, PNG) dans les fichiers ci-dessous.
              </p>
            ) : (
              <div className="space-y-1.5">
                {images.map((f) => (
                  <label key={f.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="couverture"
                      checked={couverture === f.id}
                      onChange={() => setCouverture(f.id)}
                    />
                    {f.nom}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          <Bouton
            type="submit"
            disabled={enCours}
            className="sm:w-auto sm:px-8"
          >
            {enCours ? "Enregistrement…" : "Enregistrer les informations"}
          </Bouton>
        </section>
      </form>

      {/* ---------------- Fichiers ---------------- */}
      <section className="space-y-5">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            Fichiers
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            Chaque action sur un fichier est appliquée immédiatement.
          </p>
        </div>

        {sansApercu.length > 0 && (
          <Message type="erreur">
            {sansApercu.map((f) => f.nom).join(", ")} : ajoute un PDF ou une
            image, puis rattache-le comme aperçu.
          </Message>
        )}

        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {actifs.map((f) => {
            const peutEtreApercu =
              FORMATS_APERCU.has(f.extension) && fermes.length > 0;
            return (
              <li key={f.id} className="space-y-2 py-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{f.nom}</p>
                    <p className="text-neutral-500">
                      {LIBELLES_TYPE[f.type as TypeFichier] ?? f.type} ·{" "}
                      {formaterTaille(f.taille)} · version {f.version}
                      {f.id === couverture && " · couverture"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={enCours}
                      onClick={() => setRemplacement(f)}
                      className="underline underline-offset-4"
                    >
                      Remplacer
                    </button>
                    {f.aVersionPrecedente && (
                      <button
                        type="button"
                        disabled={enCours}
                        onClick={() =>
                          executer(
                            () => restaurerVersion(f.id),
                            "Version précédente rétablie.",
                          )
                        }
                        className="text-neutral-600 hover:text-neutral-900"
                      >
                        Revenir à la version précédente
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={enCours}
                      onClick={() =>
                        executer(
                          () => supprimerFichier(f.id),
                          `${f.nom} mis à la corbeille (restaurable ${JOURS_CORBEILLE} jours).`,
                        )
                      }
                      className="text-red-700 hover:underline"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>

                {peutEtreApercu && (
                  <label className="flex items-center gap-2 text-neutral-700">
                    <span>Aperçu de :</span>
                    <select
                      value={f.apercuPour ?? ""}
                      disabled={enCours}
                      onChange={(e) =>
                        executer(
                          () => rattacherApercu(f.id, e.target.value || null),
                          "Aperçu rattaché.",
                        )
                      }
                      className="border border-neutral-300 px-2 py-1"
                    >
                      <option value="">Aucun (fichier normal)</option>
                      {fermes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nom}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {remplacement?.id === f.id && (
                  <div className="border border-neutral-300 bg-neutral-50 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-medium">
                        Nouvelle version de {f.nom} (fichier .{f.extension})
                      </p>
                      <button
                        type="button"
                        onClick={() => setRemplacement(null)}
                        className="text-neutral-500"
                      >
                        Annuler
                      </button>
                    </div>
                    <EnvoiFichiers
                      id={`remplacement-${f.id}`}
                      automatique
                      hauteur={200}
                      typesAcceptes={[`.${f.extension}`]}
                      maxFichiers={1}
                      note={`Un seul fichier .${f.extension}, 500 Mo max.`}
                      onFichierEnvoye={surNouvelleVersion}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div>
          <p className="mb-2 text-sm font-medium text-neutral-800">
            Ajouter des fichiers
          </p>
          <EnvoiFichiers
            id={`ajout-${donnees.id}`}
            automatique
            hauteur={220}
            onFichierEnvoye={surNouveauFichier}
          />
        </div>

        {supprimes.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium text-neutral-800">
              Fichiers dans la corbeille
            </p>
            <ul className="divide-y divide-neutral-100 border-y border-neutral-100 text-sm">
              {supprimes.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-neutral-600"
                >
                  <span className="truncate">
                    {f.nom} · supprimé définitivement dans{" "}
                    {joursRestants(f.supprimeLe!)} jour(s)
                  </span>
                  <button
                    type="button"
                    disabled={enCours}
                    onClick={() =>
                      executer(
                        () => restaurerFichier(f.id),
                        `${f.nom} restauré.`,
                      )
                    }
                    className="shrink-0 underline underline-offset-4"
                  >
                    Restaurer
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ---------------- Corbeille ---------------- */}
      <section className="border-t border-neutral-200 pt-8">
        <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-red-700">
          Zone sensible
        </h2>
        {confirmerCorbeille ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="text-sm">
              Le travail disparaîtra des archives. Tu pourras le restaurer
              pendant {JOURS_CORBEILLE} jours depuis « Mes travaux ».
            </p>
            <button
              type="button"
              disabled={enCours}
              onClick={() =>
                demarrer(async () => {
                  const r = await mettreTravailCorbeille(donnees.id);
                  if (r.ok) router.push("/mes-travaux?corbeille=1");
                  else setMessage({ type: "erreur", texte: r.erreur });
                })
              }
              className="bg-red-700 px-4 py-2 text-sm font-medium text-white"
            >
              Confirmer
            </button>
            <button
              type="button"
              onClick={() => setConfirmerCorbeille(false)}
              className="text-sm text-neutral-600"
            >
              Annuler
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmerCorbeille(true)}
            className="mt-3 border border-red-700 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Mettre ce travail à la corbeille
          </button>
        )}
      </section>
    </div>
  );
}
