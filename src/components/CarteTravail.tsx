import Link from "next/link";
import type { CarteTravailDonnees } from "@/lib/galerie";
import { LIBELLES_TYPE } from "@/lib/fichiers";
import { CATEGORIES_TRAVAIL } from "@/lib/archives";
import { BoutonFavori } from "./BoutonFavori";

/**
 * Carte d'un travail dans une grille.
 * - connecte = false : vignette floutée (générée floue par le serveur) + invitation à se connecter.
 */
export function CarteTravail({
  t,
  connecte,
  favori,
}: {
  t: CarteTravailDonnees;
  connecte: boolean;
  favori?: boolean;
}) {
  const version = encodeURIComponent(t.updated_at);
  const lien = connecte
    ? `/travaux/${t.id}`
    : `/connexion?suivant=${encodeURIComponent(`/travaux/${t.id}`)}`;

  return (
    <Link href={lien} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/vignettes/${t.id}?l=480&v=${version}`}
          srcSet={
            connecte
              ? `/api/vignettes/${t.id}?l=480&v=${version} 480w, /api/vignettes/${t.id}?l=960&v=${version} 960w`
              : undefined
          }
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          alt={connecte ? `Couverture : ${t.titre}` : ""}
          loading="lazy"
          className={`h-full w-full object-cover transition duration-500 ${
            connecte ? "group-hover:scale-[1.03]" : "scale-110 blur-xl"
          }`}
        />
        {!connecte && (
          <div className="absolute inset-0 grid place-items-center bg-white/20">
            <span className="bg-white/95 px-3 py-1.5 text-xs font-medium tracking-wide">
              Connecte-toi pour voir
            </span>
          </div>
        )}
        {t.categorie && t.categorie !== "projet" && (
          <span className="absolute left-3 top-3 bg-neutral-900 px-2 py-0.5 text-xs font-medium tracking-wide text-white">
            {CATEGORIES_TRAVAIL[t.categorie]?.label}
          </span>
        )}
        {connecte && favori !== undefined && (
          <div className="absolute right-3 top-3">
            <BoutonFavori travailId={t.id} favori={favori} />
          </div>
        )}
      </div>
      <div className="mt-3 space-y-1">
        <h3 className="font-medium leading-snug group-hover:underline group-hover:underline-offset-4">
          {t.titre}
        </h3>
        <p className="text-sm text-neutral-500">
          {[t.auteur_nom, t.annee_etude, t.matiere].filter(Boolean).join(" · ")}
        </p>
        <p className="text-xs uppercase tracking-[0.08em] text-neutral-400">
          {t.types.map((ty) => LIBELLES_TYPE[ty]).join(" · ")}
        </p>
      </div>
    </Link>
  );
}

export function GrilleTravaux({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {children}
    </div>
  );
}
