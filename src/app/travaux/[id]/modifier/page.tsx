import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getProfilCourant } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ChargeurModification } from "./ChargeurModification";
import type { DonneesModification } from "./FormulaireModification";

export const metadata: Metadata = { title: "Modifier un travail" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PageModifier({
  params,
}: PageProps<"/travaux/[id]/modifier">) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-12">
      <Suspense
        fallback={<div className="h-96 animate-pulse bg-neutral-100" />}
      >
        <Contenu params={params} />
      </Suspense>
    </div>
  );
}

async function Contenu({
  params,
}: {
  params: PageProps<"/travaux/[id]/modifier">["params"];
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const profil = await getProfilCourant();
  if (!profil)
    redirect(
      `/connexion?suivant=${encodeURIComponent(`/travaux/${id}/modifier`)}`,
    );

  const supabase = await createClient();
  const [{ data: t }, { data: tags }] = await Promise.all([
    supabase
      .from("travaux")
      .select(
        "id, titre, description, logiciel, annee_etude, categorie, matiere, annee_universitaire, coauteurs, auteur_id, statut, couverture_id, travail_tags(tag_id), fichiers!fichiers_travail_id_fkey(id, nom, extension, type, taille, apercu_pour, version, cle_precedente, supprime_le, ordre)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("tags").select("id, nom").order("nom"),
  ]);

  if (!t) notFound();
  const peutGerer =
    (t.auteur_id === profil.id && profil.role !== "externe") ||
    profil.role === "admin";
  if (!peutGerer) redirect(`/travaux/${id}`);

  const donnees: DonneesModification = {
    id: t.id,
    titre: t.titre,
    description: t.description ?? "",
    logiciel: t.logiciel,
    anneeEtude: t.annee_etude,
    categorie: t.categorie,
    matiere: t.matiere ?? "",
    anneeUniversitaire: t.annee_universitaire ?? "",
    estAdmin: profil.role === "admin",
    coauteurs: (t.coauteurs ?? []).join(", "),
    tags: (t.travail_tags ?? []).map((x: { tag_id: string }) => x.tag_id),
    couvertureId: t.couverture_id,
    statut: t.statut,
    fichiers: (t.fichiers ?? [])
      .sort((a: { ordre: number }, b: { ordre: number }) => a.ordre - b.ordre)
      .map((f: Record<string, unknown>) => ({
        id: f.id as string,
        nom: f.nom as string,
        extension: f.extension as string,
        type: f.type as string,
        taille: f.taille as number,
        apercuPour: (f.apercu_pour as string | null) ?? null,
        version: f.version as number,
        aVersionPrecedente: !!f.cle_precedente,
        supprimeLe: (f.supprime_le as string | null) ?? null,
      })),
  };

  return (
    <>
      <Link
        href={`/travaux/${id}`}
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← Retour au travail
      </Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Modifier « {t.titre} »
      </h1>
      <p className="mt-2 max-w-2xl text-neutral-600">
        Les changements sont visibles tout de suite, sans nouvelle validation.
        Les admins sont prévenus, et chaque fichier garde sa version précédente.
      </p>
      <div className="mt-10">
        <ChargeurModification donnees={donnees} tags={tags ?? []} />
      </div>
    </>
  );
}
