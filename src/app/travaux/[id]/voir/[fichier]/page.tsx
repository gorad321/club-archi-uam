import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getProfilCourant } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formaterTaille } from "@/lib/fichiers";
import {
  LIBELLES_VISIONNEUSE,
  peutVisionner,
  typeVisionneuse,
} from "@/lib/visionneuse";
import { Visionneuse } from "@/components/visionneuses/Visionneuse";

export const metadata: Metadata = { title: "Visionneuse" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Fichier = {
  id: string;
  nom: string;
  extension: string;
  taille: number;
  apercu_pour: string | null;
  ordre: number;
};

export default function PageVisionneuse({
  params,
}: PageProps<"/travaux/[id]/voir/[fichier]">) {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-6">
      <Suspense
        fallback={
          <div className="h-[calc(100dvh-9rem)] animate-pulse bg-neutral-100" />
        }
      >
        <Contenu params={params} />
      </Suspense>
    </div>
  );
}

async function Contenu({
  params,
}: {
  params: PageProps<"/travaux/[id]/voir/[fichier]">["params"];
}) {
  const { id, fichier } = await params;
  if (!UUID.test(id) || !UUID.test(fichier)) notFound();

  const profil = await getProfilCourant();
  if (!profil)
    redirect(
      `/connexion?suivant=${encodeURIComponent(`/travaux/${id}/voir/${fichier}`)}`,
    );

  const supabase = await createClient();
  const { data } = await supabase
    .from("travaux")
    .select(
      "id, titre, fichiers!fichiers_travail_id_fkey(id, nom, extension, taille, apercu_pour, ordre)",
    )
    .eq("id", id)
    .is("fichiers.supprime_le", null)
    .maybeSingle();
  const t = data as unknown as {
    id: string;
    titre: string;
    fichiers: Fichier[];
  } | null;
  if (!t) notFound();

  const estMembre = profil.role === "membre" || profil.role === "admin";
  const f = t.fichiers.find((x) => x.id === fichier);
  if (!f) notFound();

  // Ordre de la page du travail : chaque fichier source suivi de ses aperçus
  const tries = [...t.fichiers].sort((a, b) => a.ordre - b.ordre);
  const ordonnes = tries
    .filter((x) => !x.apercu_pour)
    .flatMap((x) => [x, ...tries.filter((a) => a.apercu_pour === x.id)]);
  const visibles = ordonnes.filter((x) =>
    peutVisionner(x.extension, estMembre),
  );
  const i = visibles.findIndex((x) => x.id === f.id);
  const precedent = i > 0 ? visibles[i - 1] : null;
  const suivant = i >= 0 && i < visibles.length - 1 ? visibles[i + 1] : null;

  const autorise = peutVisionner(f.extension, estMembre);
  const type = typeVisionneuse(f.extension);
  const lienVers = (x: Fichier) => `/travaux/${t.id}/voir/${x.id}`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/travaux/${t.id}`}
            className="text-sm text-neutral-500 hover:text-neutral-900"
          >
            ← {t.titre}
          </Link>
          <h1 className="mt-1 truncate text-lg font-semibold">{f.nom}</h1>
          <p className="text-xs text-neutral-500">
            {type ? LIBELLES_VISIONNEUSE[type] : f.extension.toUpperCase()} ·{" "}
            {formaterTaille(f.taille)}
            {visibles.length > 1 &&
              i >= 0 &&
              ` · fichier ${i + 1} sur ${visibles.length}`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          {precedent && (
            <Link
              href={lienVers(precedent)}
              title={precedent.nom}
              className="border border-neutral-300 px-3 py-1.5 hover:bg-neutral-100"
            >
              ← Précédent
            </Link>
          )}
          {suivant && (
            <Link
              href={lienVers(suivant)}
              title={suivant.nom}
              className="border border-neutral-300 px-3 py-1.5 hover:bg-neutral-100"
            >
              Suivant →
            </Link>
          )}
          {estMembre && (
            <a
              href={`/api/fichiers/${f.id}?mode=attachment`}
              className="bg-neutral-900 px-3 py-1.5 text-white hover:bg-neutral-700"
            >
              Télécharger
            </a>
          )}
        </div>
      </div>

      <div className="h-[calc(100dvh-10rem)] min-h-[420px] overflow-hidden border border-neutral-200">
        {autorise ? (
          <Visionneuse
            key={f.id}
            id={f.id}
            nom={f.nom}
            extension={f.extension}
            taille={f.taille}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-neutral-50 p-6 text-center text-sm text-neutral-600">
            {type
              ? "La consultation des fichiers sources est réservée aux membres UAM. Tu peux ouvrir les aperçus (PDF, images) de ce travail."
              : "Ce format ne peut pas être affiché dans le navigateur. Utilise son aperçu PDF ou image."}
          </div>
        )}
      </div>
    </div>
  );
}
