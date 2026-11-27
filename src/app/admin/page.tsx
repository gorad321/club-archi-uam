import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BoutonNettoyage } from "./BoutonNettoyage";
import { formaterGo, GO, GRATUIT_GO } from "@/lib/stockage-regles";
import { ListeJournal } from "@/components/ListeJournal";
import type { LigneJournal } from "@/lib/journal";

export const metadata: Metadata = { title: "Espace admin" };

export default function PageAdmin() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu />
    </Suspense>
  );
}

async function compter(
  table: "profiles" | "travaux",
  filtre?: [string, string],
) {
  const supabase = await createClient();
  let q = supabase.from(table).select("*", { count: "exact", head: true });
  if (filtre) q = q.eq(filtre[0], filtre[1]);
  const { count } = await q;
  return count ?? 0;
}

async function Contenu() {
  const profil = await exigerAdmin();

  const [
    enAttente,
    valides,
    refuses,
    comptes,
    membres,
    externes,
    bloques,
    corbeille,
  ] = await Promise.all([
    compter("travaux", ["statut", "en_attente"]),
    compter("travaux", ["statut", "valide"]),
    compter("travaux", ["statut", "refuse"]),
    compter("profiles"),
    compter("profiles", ["role", "membre"]),
    compter("profiles", ["role", "externe"]),
    compter("profiles", ["statut", "bloque"]),
    compter("travaux", ["statut", "corbeille"]),
  ]);

  const supabase = await createClient();
  const { data: journal } = await supabase
    .from("journal")
    .select(
      "id, cree_le, acteur_nom, action, travail_id, travail_titre, details",
    )
    .neq("action", "ouverture")
    .order("cree_le", { ascending: false })
    .limit(10);
  const recents = (journal ?? []) as LigneJournal[];
  const { data: dernierReleve } = await supabase
    .from("stockage_releves")
    .select("octets")
    .order("cree_le", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">
        Bonjour {profil.nom_complet.split(" ")[0] || "admin"}
      </h1>

      {enAttente > 0 ? (
        <Link
          href="/admin/validation"
          className="mt-8 flex items-center justify-between border border-amber-300 bg-amber-50 px-6 py-5 transition hover:bg-amber-100"
        >
          <span>
            <span className="text-2xl font-semibold tabular-nums">
              {enAttente}
            </span>{" "}
            {enAttente > 1 ? "travaux attendent" : "travail attend"} ta
            validation
          </span>
          <span className="text-sm font-medium">Valider →</span>
        </Link>
      ) : (
        <p className="mt-8 border border-neutral-200 px-6 py-5 text-neutral-600">
          Aucun travail en attente. Tout est à jour ✓
        </p>
      )}

      <h2 className="mt-12 text-sm font-medium uppercase tracking-[0.15em] text-neutral-500">
        Travaux
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <Stat label="En attente" valeur={enAttente} href="/admin/validation" />
        <Stat
          label="Validés"
          valeur={valides}
          href="/admin/validation?statut=valide"
        />
        <Stat
          label="Refusés"
          valeur={refuses}
          href="/admin/validation?statut=refuse"
        />
        <Stat
          label="Corbeille"
          valeur={corbeille}
          href="/admin/validation?statut=corbeille"
        />
      </div>

      <h2 className="mt-12 text-sm font-medium uppercase tracking-[0.15em] text-neutral-500">
        Comptes
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <Stat label="Total" valeur={comptes} href="/admin/comptes" />
        <Stat
          label="Membres UAM"
          valeur={membres}
          href="/admin/comptes?role=membre"
        />
        <Stat
          label="Comptes externes"
          valeur={externes}
          href="/admin/comptes?role=externe"
        />
        <Stat
          label="Bloqués"
          valeur={bloques}
          href="/admin/comptes?statut=bloque"
        />
      </div>

      <h2 className="mt-12 text-sm font-medium uppercase tracking-[0.15em] text-neutral-500">
        Stockage
      </h2>
      <Link
        href="/admin/stockage"
        className="mt-4 block border border-neutral-200 p-6 transition hover:border-neutral-900"
      >
        {dernierReleve ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className="text-4xl font-semibold tabular-nums">
                {formaterGo(dernierReleve.octets as number)}
              </p>
              <p className="text-sm text-neutral-500">
                sur {GRATUIT_GO} Go gratuits chez Backblaze
              </p>
            </div>
            <div className="mt-4 h-1.5 bg-neutral-100">
              <div
                className="h-1.5 bg-neutral-900"
                style={{
                  width: `${Math.min(100, Math.max(0.5, ((dernierReleve.octets as number) / (GRATUIT_GO * GO)) * 100))}%`,
                }}
              />
            </div>
          </>
        ) : (
          <p className="text-sm text-neutral-600">
            Pas encore de mesure : ouvre la page Stockage et clique sur «
            Mesurer maintenant ».
          </p>
        )}
      </Link>

      <div className="mt-12 flex items-end justify-between">
        <h2 className="text-sm font-medium uppercase tracking-[0.15em] text-neutral-500">
          Activité récente
        </h2>
        <Link
          href="/admin/journal"
          className="text-sm underline underline-offset-4"
        >
          Tout le journal →
        </Link>
      </div>
      <div className="mt-4">
        <ListeJournal lignes={recents} />
      </div>

      <h2 className="mt-12 text-sm font-medium uppercase tracking-[0.15em] text-neutral-500">
        Nettoyage
      </h2>
      <div className="mt-4 border border-neutral-200 p-6">
        <p className="max-w-2xl text-sm text-neutral-600">
          Chaque nuit, le site supprime définitivement les travaux et fichiers
          restés plus de 10 jours dans la corbeille, et les fichiers envoyés il
          y a plus de 7 jours mais jamais rattachés à un travail. Tu peux aussi
          le lancer à la main.
        </p>
        <div className="mt-4">
          <BoutonNettoyage />
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  valeur,
  href,
}: {
  label: string;
  valeur: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="border border-neutral-200 p-6 transition hover:border-neutral-900"
    >
      <p className="text-sm text-neutral-500">{label}</p>
      <p className="mt-2 text-4xl font-semibold tabular-nums">{valeur}</p>
    </Link>
  );
}
