"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { proposerTravail, verifierZipDepose } from "@/app/actions/travaux";
import { Bouton, Champ, ChampSelect, Message } from "@/components/ui";
import type { FichierEnvoye } from "@/components/EnvoiFichiers";
import {
  ANNEES_ETUDE_LISTE,
  devinerLogiciel,
  EXIGE_APERCU,
  extensionDe,
  FORMATS_APERCU,
  FORMATS_COUVERTURE,
  formaterTaille,
  infoFichier,
  LIBELLES_TYPE,
} from "@/lib/fichiers";
import {
  anneesUniversitaires,
  anneeUniversitaireCourante,
  categoriesPermises,
  CATEGORIES_TRAVAIL,
  LOGICIEL_OBLIGATOIRE,
  type CategorieTravail,
} from "@/lib/archives";

const EnvoiFichiers = dynamic(
  () => import("@/components/EnvoiFichiers").then((m) => m.EnvoiFichiers),
  {
    ssr: false,
    loading: () => <div className="h-[260px] animate-pulse bg-neutral-100" />,
  },
);

type Fichier = FichierEnvoye & {
  apercuPour: string | null;
  erreur?: string | null;
  verification?: boolean;
};
type Tag = { id: string; nom: string };

const CLE_BROUILLON = "brouillon-travail-v1";

type Brouillon = {
  categorie?: CategorieTravail;
  matiere?: string;
  anneeUniversitaire?: string;
  titre?: string;
  description?: string;
  logicielSaisi?: string | null;
  annee?: string;
  coauteurs?: string;
  tagsChoisis?: string[];
  fichiers?: Fichier[];
  couverture?: string | null;
};

function lireBrouillon(): Brouillon | null {
  try {
    return JSON.parse(localStorage.getItem(CLE_BROUILLON) ?? "null");
  } catch {
    return null;
  }
}

export function FormulaireTravail({
  tags,
  anneeParDefaut,
  estAdmin,
}: {
  tags: Tag[];
  anneeParDefaut: string | null;
  estAdmin: boolean;
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  // Brouillon : si la page est rechargée, on retrouve le formulaire et les fichiers déjà envoyés.
  // (Ce composant n'est rendu que dans le navigateur : localStorage est disponible.)
  const [b] = useState(lireBrouillon);
  const permises = categoriesPermises(estAdmin);
  const [categorie, setCategorie] = useState<CategorieTravail>(
    b?.categorie && permises.includes(b.categorie) ? b.categorie : "projet",
  );
  const [matiere, setMatiere] = useState<string>(b?.matiere ?? "");
  const [anneeUniversitaire, setAnneeUniversitaire] = useState<string>(
    b?.anneeUniversitaire ?? anneeUniversitaireCourante(),
  );
  const [titre, setTitre] = useState<string>(b?.titre ?? "");
  const [description, setDescription] = useState<string>(b?.description ?? "");
  const [logicielSaisi, setLogicielSaisi] = useState<string | null>(
    b?.logicielSaisi ?? null,
  );
  const [annee, setAnnee] = useState<string>(b?.annee || anneeParDefaut || "");
  const [coauteurs, setCoauteurs] = useState<string>(b?.coauteurs ?? "");
  const [tagsChoisis, setTagsChoisis] = useState<string[]>(
    b?.tagsChoisis ?? [],
  );
  const [fichiers, setFichiers] = useState<Fichier[]>(() =>
    (b?.fichiers ?? []).map((f) => ({ ...f, verification: false })),
  );
  const [couverture, setCouverture] = useState<string | null>(
    b?.couverture ?? null,
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        CLE_BROUILLON,
        JSON.stringify({
          categorie,
          matiere,
          anneeUniversitaire,
          titre,
          description,
          logicielSaisi,
          annee,
          coauteurs,
          tagsChoisis,
          fichiers,
          couverture,
        }),
      );
    } catch {}
  }, [
    categorie,
    matiere,
    anneeUniversitaire,
    titre,
    description,
    logicielSaisi,
    annee,
    coauteurs,
    tagsChoisis,
    fichiers,
    couverture,
  ]);

  // Logiciel deviné à partir des fichiers, tant que l'utilisateur ne l'a pas changé
  const logiciel = logicielSaisi ?? devinerLogiciel(fichiers.map((f) => f.nom));

  const ajouterFichier = useCallback((f: FichierEnvoye) => {
    const estZip = extensionDe(f.nom) === "zip";
    setFichiers((liste) =>
      liste.some((x) => x.cle === f.cle)
        ? liste
        : [...liste, { ...f, apercuPour: null, verification: estZip }],
    );
    setCouverture(
      (c) => c ?? (FORMATS_COUVERTURE.has(extensionDe(f.nom)) ? f.cle : null),
    );
    // Shapefile : on vérifie le contenu du zip tout de suite
    if (estZip) {
      verifierZipDepose(f.cle, f.nom)
        .catch(() => null)
        .then((erreur) =>
          setFichiers((liste) =>
            liste.map((x) =>
              x.cle === f.cle ? { ...x, erreur, verification: false } : x,
            ),
          ),
        );
    }
  }, [setCouverture, setFichiers]);

  async function retirer(cle: string) {
    setFichiers((liste) =>
      liste
        .filter((f) => f.cle !== cle)
        .map((f) => (f.apercuPour === cle ? { ...f, apercuPour: null } : f)),
    );
    setCouverture((c) => (c === cle ? null : c));
    try {
      const { supprimerEnvoi } = await import("@/components/EnvoiFichiers");
      await supprimerEnvoi(cle);
    } catch {}
  }

  const fermes = fichiers.filter((f) => EXIGE_APERCU.has(extensionDe(f.nom)));
  const aperçusPossibles = fichiers.filter((f) =>
    FORMATS_APERCU.has(extensionDe(f.nom)),
  );
  const images = fichiers.filter((f) =>
    FORMATS_COUVERTURE.has(extensionDe(f.nom)),
  );

  const problemes = useMemo(() => {
    const p: string[] = [];
    for (const f of fermes)
      if (!fichiers.some((a) => a.apercuPour === f.cle))
        p.push(`${f.nom} : rattache un export PDF ou une image.`);
    if (fichiers.length > 0 && !couverture)
      p.push("Choisis une image de couverture (ajoute un JPG ou PNG).");
    for (const f of fichiers) if (f.erreur) p.push(f.erreur);
    if (fichiers.some((f) => f.verification))
      p.push("Vérification du zip en cours…");
    return p;
  }, [fermes, fichiers, couverture]);

  function basculerTag(id: string) {
    setTagsChoisis((t) =>
      t.includes(id) ? t.filter((x) => x !== id) : [...t, id],
    );
  }

  function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    demarrer(async () => {
      const r = await proposerTravail({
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
        fichiers: fichiers.map((f) => ({
          cle: f.cle,
          nom: f.nom,
          apercuPour: f.apercuPour,
        })),
        couverture,
      });
      if (!r.ok) {
        setErreur(r.erreur);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      try {
        localStorage.removeItem(CLE_BROUILLON);
      } catch {}
      router.push("/mes-travaux?nouveau=1");
    });
  }

  return (
    <form
      onSubmit={soumettre}
      className="grid gap-12 lg:grid-cols-[1fr_1.15fr]"
    >
      {erreur && (
        <div className="lg:col-span-2">
          <Message type="erreur">{erreur}</Message>
        </div>
      )}

      {/* Colonne 1 : informations */}
      <section className="space-y-5">
        <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
          1 · Informations
        </h2>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-neutral-800">
            Catégorie
          </legend>
          <div className="flex flex-wrap gap-2">
            {permises.map((c) => (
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
          {!estAdmin && (
            <p className="mt-1.5 text-xs text-neutral-500">
              Les cours sont publiés par les admins.
            </p>
          )}
        </fieldset>
        <Champ
          label={categorie === "projet" ? "Nom du projet" : "Titre"}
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
            placeholder="Ex. : Atelier de projet, Urbanisme"
          />
          <ChampSelect
            label="Année universitaire"
            value={anneeUniversitaire}
            onChange={(e) => setAnneeUniversitaire(e.target.value)}
            required
          >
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
                ? "Logiciel(s) utilisé(s)"
                : "Logiciel(s) utilisé(s) (facultatif)"
            }
            value={logiciel}
            onChange={(e) => setLogicielSaisi(e.target.value)}
            required={LOGICIEL_OBLIGATOIRE.has(categorie)}
            maxLength={120}
            aide="Deviné à partir des fichiers, modifiable. Sépare-les par des virgules."
          />
          <ChampSelect
            label="Niveau"
            value={annee}
            onChange={(e) => setAnnee(e.target.value)}
            required
          >
            <option value="">Choisir…</option>
            {ANNEES_ETUDE_LISTE.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </ChampSelect>
        </div>
        <Champ
          label="Co-auteurs (facultatif)"
          value={coauteurs}
          onChange={(e) => setCoauteurs(e.target.value)}
          placeholder="Ex. : Fatou Ndiaye, Moussa Fall"
          aide="Pour un travail de groupe, sépare les noms par des virgules."
        />
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-neutral-800">
            Tags (au moins un)
          </legend>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => {
              const actif = tagsChoisis.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => basculerTag(t.id)}
                  aria-pressed={actif}
                  className={`border px-3 py-1.5 text-sm transition ${
                    actif
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 hover:border-neutral-900"
                  }`}
                >
                  {t.nom}
                </button>
              );
            })}
          </div>
        </fieldset>
      </section>

      {/* Colonne 2 : fichiers */}
      <section className="space-y-5">
        <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
          2 · Fichiers
        </h2>
        <EnvoiFichiers
          onFichierEnvoye={ajouterFichier}
          hauteur={260}
          automatique
        />

        {fichiers.length > 0 && (
          <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
            {fichiers.map((f) => {
              const ext = extensionDe(f.nom);
              const info = infoFichier(f.nom);
              const ferme = EXIGE_APERCU.has(ext);
              const peutEtreApercu =
                FORMATS_APERCU.has(ext) && fermes.length > 0;
              const peutEtreCouverture = FORMATS_COUVERTURE.has(ext);
              return (
                <li key={f.cle} className="space-y-2 py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{f.nom}</p>
                      <p className="text-neutral-500">
                        {info ? LIBELLES_TYPE[info.type] : ext} ·{" "}
                        {formaterTaille(f.taille)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => retirer(f.cle)}
                      className="shrink-0 text-neutral-500 hover:text-red-700"
                    >
                      Retirer
                    </button>
                  </div>

                  {ferme && !fichiers.some((a) => a.apercuPour === f.cle) && (
                    <p className="text-amber-700">
                      Ce format ne s&apos;affiche pas dans le navigateur. Ajoute
                      aussi le PDF (ou une image) de ce plan, puis choisis ce
                      fichier dans « Aperçu de » sous le PDF.
                    </p>
                  )}

                  {f.verification && (
                    <p className="text-neutral-500">
                      Vérification du contenu du zip…
                    </p>
                  )}
                  {f.erreur && (
                    <p className="font-medium text-red-700">{f.erreur}</p>
                  )}
                  {extensionDe(f.nom) === "zip" &&
                    f.verification === false &&
                    !f.erreur && (
                      <p className="text-emerald-700">Shapefile complet ✓</p>
                    )}

                  {peutEtreApercu && (
                    <label className="flex items-center gap-2 text-neutral-700">
                      <span>Aperçu de :</span>
                      <select
                        value={f.apercuPour ?? ""}
                        onChange={(e) =>
                          setFichiers((l) =>
                            l.map((x) =>
                              x.cle === f.cle
                                ? { ...x, apercuPour: e.target.value || null }
                                : x,
                            ),
                          )
                        }
                        className="border border-neutral-300 px-2 py-1"
                      >
                        <option value="">Aucun (fichier normal)</option>
                        {fermes.map((c) => (
                          <option key={c.cle} value={c.cle}>
                            {c.nom}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {peutEtreCouverture && (
                    <label className="flex items-center gap-2 text-neutral-700">
                      <input
                        type="radio"
                        name="couverture"
                        checked={couverture === f.cle}
                        onChange={() => setCouverture(f.cle)}
                      />
                      Image de couverture
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {images.length === 0 && fichiers.length > 0 && (
          <p className="text-sm text-neutral-600">
            Ajoute au moins une image (JPG ou PNG) : elle servira de couverture.
          </p>
        )}
        {aperçusPossibles.length === 0 && fermes.length > 0 && (
          <p className="text-sm text-neutral-600">
            Astuce : dans AutoCAD, Revit ou SketchUp, « Imprimer » ou « Exporter
            » en PDF suffit.
          </p>
        )}
      </section>

      <div className="space-y-3 border-t border-neutral-200 pt-6 lg:col-span-2">
        {problemes.length > 0 && (
          <ul className="list-inside list-disc text-sm text-amber-700">
            {problemes.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Bouton
            type="submit"
            disabled={enCours || fichiers.length === 0 || problemes.length > 0}
            className="sm:w-auto sm:px-8"
          >
            {enCours ? "Vérification et envoi…" : "Proposer ce travail"}
          </Bouton>
          <p className="text-sm text-neutral-500">
            Il sera visible après validation par un admin du club.
          </p>
        </div>
      </div>
    </form>
  );
}
