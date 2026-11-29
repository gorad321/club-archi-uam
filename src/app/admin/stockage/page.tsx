import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LIBELLES_TYPE, type TypeFichier } from "@/lib/fichiers";
import {
  coutMensuel,
  formaterFcfa,
  formaterGo,
  GO,
  GRATUIT_GO,
  PALIERS_GO,
} from "@/lib/stockage-regles";
import { GraphiqueStockage, type Point } from "./Graphique";
import { BoutonMesurer } from "./BoutonMesurer";

export const metadata: Metadata = { title: "Stockage" };

type Stats = {
  actifs: number;
  corbeille: number;
  nb_fichiers: number;
  nb_versions: number;
  par_type: { type: TypeFichier; nb: number; octets: number }[];
  travaux: {
    id: string;
    titre: string;
    auteur_nom: string;
    statut: string;
    nb: number;
    octets: number;
  }[];
  auteurs: {
    auteur_id: string;
    nom: string;
    nb_travaux: number;
    octets: number;
  }[];
};

export default function PageStockage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-neutral-100" />}>
      <Contenu />
    </Suspense>
  );
}

const ilYa = (d: string) => {
  const min = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (min < 2) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} jours`;
};

/** Début de la période affichée (hors du composant : la date du jour n'est lue qu'ici). */
function ilYa90Jours() {
  return new Date(Date.now() - 90 * 86_400_000).toISOString();
}

async function Contenu() {
  await exigerAdmin();
  const supabase = await createClient();
  const depuis = ilYa90Jours();
  const [{ data: releves }, { data: stats }, { data: alertes }] =
    await Promise.all([
      supabase
        .from("stockage_releves")
        .select("cree_le, octets, objets, details")
        .gte("cree_le", depuis)
        .order("cree_le"),
      supabase.rpc("stats_stockage"),
      supabase
        .from("stockage_alertes")
        .select("palier_go, envoye_le")
        .order("palier_go"),
    ]);
  const s = stats as Stats | null;
  const liste = (releves ?? []) as {
    cree_le: string;
    octets: number;
    objets: number;
    details: Record<string, number>;
  }[];
  const dernier = liste.at(-1);

  // Une mesure par jour (la dernière de la journée) pour le graphique
  const parJour = new Map<string, Point>();
  for (const r of liste)
    parJour.set(r.cree_le.slice(0, 10), { date: r.cree_le, octets: r.octets });
  const points = [...parJour.values()];

  const total = dernier?.octets ?? 0;
  const pourcent = Math.min(100, (total / (GRATUIT_GO * GO)) * 100);
  const cout = coutMensuel(total);
  const autres = Math.max(0, total - (s?.actifs ?? 0) - (s?.corbeille ?? 0));
  const maxType = Math.max(1, ...(s?.par_type ?? []).map((t) => t.octets));
  const prochain = PALIERS_GO.find((p) => p * GO > total);

  return (
    <div className="max-w-5xl space-y-12">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Stockage</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Espace réellement occupé dans Backblaze, mesuré chaque nuit. Les{" "}
            {GRATUIT_GO} premiers Go sont gratuits, puis environ 6,95 $ par To
            et par mois. Les admins reçoivent un email à chaque palier franchi.
          </p>
        </div>
        <BoutonMesurer />
      </div>

      {/* Chiffre principal */}
      <section className="grid gap-6 border border-neutral-200 p-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.15em] text-neutral-500">
            Utilisé
          </p>
          <p className="mt-2 text-5xl font-semibold tracking-tight">
            {dernier ? formaterGo(total) : "Pas encore mesuré"}
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            {dernier
              ? `${dernier.objets.toLocaleString("fr-FR")} fichiers dans Backblaze · mesuré ${ilYa(dernier.cree_le)}`
              : "Aucune mesure pour l'instant : clique sur « Mesurer maintenant »."}
          </p>
          <div className="mt-5">
            <div className="h-2 bg-neutral-100">
              <div
                className={`h-2 ${pourcent >= 80 ? "bg-amber-600" : "bg-neutral-900"}`}
                style={{ width: `${Math.max(pourcent, total ? 0.5 : 0)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              {total < GRATUIT_GO * GO
                ? `${pourcent.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % des ${GRATUIT_GO} Go gratuits`
                : `Au-delà des ${GRATUIT_GO} Go gratuits`}
            </p>
          </div>
        </div>
        <dl className="grid content-start gap-4 text-sm md:border-l md:border-neutral-200 md:pl-6">
          <div>
            <dt className="text-neutral-500">Coût estimé ce mois-ci</dt>
            <dd className="mt-0.5 text-lg font-medium">
              {cout.usd === 0
                ? "Gratuit"
                : `${cout.usd.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} $ (${formaterFcfa(cout.fcfa)})`}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Prochaine alerte email</dt>
            <dd className="mt-0.5 font-medium">
              {prochain ? `à ${prochain} Go` : "Aucune"}
            </dd>
          </div>
          {(alertes ?? []).length > 0 && (
            <div>
              <dt className="text-neutral-500">Paliers déjà signalés</dt>
              <dd className="mt-0.5">
                {(alertes ?? []).map((a) => `${a.palier_go} Go`).join(" · ")}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <section>
        <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
          Évolution (90 derniers jours)
        </h2>
        <div className="mt-4 border border-neutral-200 p-4">
          <GraphiqueStockage points={points} gratuitGo={GRATUIT_GO} />
        </div>
      </section>

      {s && (
        <div className="grid gap-12 lg:grid-cols-2">
          <section>
            <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
              Répartition
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              {s.par_type.map((t) => (
                <li key={t.type}>
                  <div className="flex justify-between gap-3">
                    <span>
                      {LIBELLES_TYPE[t.type] ?? t.type}{" "}
                      <span className="text-neutral-500">
                        · {t.nb} fichier{t.nb > 1 ? "s" : ""}
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">
                      {formaterGo(t.octets)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-neutral-100">
                    <div
                      className="h-1.5 rounded-r-sm bg-neutral-900"
                      style={{ width: `${(t.octets / maxType) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-6 space-y-2 border-t border-neutral-200 pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-600">
                  Corbeille{" "}
                  <span className="text-neutral-400">
                    (supprimée après 10 jours)
                  </span>
                </dt>
                <dd className="tabular-nums">{formaterGo(s.corbeille)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-neutral-600">
                  Autres{" "}
                  <span className="text-neutral-400">
                    (versions précédentes de {s.nb_versions} fichier
                    {s.nb_versions > 1 ? "s" : ""}, images de la vitrine, envois
                    en cours)
                  </span>
                </dt>
                <dd className="tabular-nums">
                  {dernier ? formaterGo(autres) : "Pas encore mesuré"}
                </dd>
              </div>
            </dl>
          </section>

          <section>
            <h2 className="text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
              Travaux les plus lourds
            </h2>
            {s.travaux.length ? (
              <ol className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200 text-sm">
                {s.travaux.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="min-w-0">
                      <Link
                        href={`/travaux/${t.id}`}
                        className="font-medium hover:underline"
                      >
                        {t.titre}
                      </Link>
                      <span className="text-neutral-500">
                        {" "}
                        · {t.auteur_nom}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formaterGo(t.octets)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-neutral-500">Aucun travail.</p>
            )}

            <h2 className="mt-10 text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
              Plus gros contributeurs
            </h2>
            {s.auteurs.length ? (
              <ol className="mt-4 divide-y divide-neutral-200 border-y border-neutral-200 text-sm">
                {s.auteurs.map((a) => (
                  <li
                    key={a.auteur_id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span>
                      {a.nom}
                      <span className="text-neutral-500">
                        {" "}
                        · {a.nb_travaux} travail{a.nb_travaux > 1 ? "x" : ""}
                      </span>
                    </span>
                    <span className="tabular-nums">{formaterGo(a.octets)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-neutral-500">
                Aucun contributeur.
              </p>
            )}
          </section>
        </div>
      )}

      <section className="border border-neutral-200 bg-neutral-50 p-6 text-sm">
        <h2 className="font-medium">Éviter les mauvaises surprises</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-neutral-700">
          <li>
            Dans Backblaze, <strong>Billing</strong> : enregistre la carte du
            club. Sans carte, Backblaze bloque les envois une fois les{" "}
            {GRATUIT_GO} Go atteints.
          </li>
          <li>
            Dans <strong>Caps &amp; Alerts</strong> : fixe un plafond quotidien
            (par exemple 1 $ par jour pour le stockage et le téléchargement).
            Backblaze arrête alors le service plutôt que de dépasser le budget,
            et envoie ses propres alertes.
          </li>
          <li>
            Pour libérer de la place : vide la corbeille depuis{" "}
            <Link href="/admin" className="underline underline-offset-4">
              le tableau de bord
            </Link>{" "}
            (bouton Nettoyage) ou demande aux auteurs des travaux les plus
            lourds d&apos;alléger leurs fichiers (commande PURGER dans AutoCAD,
            par exemple).
          </li>
        </ol>
      </section>
    </div>
  );
}
