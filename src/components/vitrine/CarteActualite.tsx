import Link from "next/link";
import {
  CATEGORIES_ACTUALITE,
  estAVenir,
  formaterDateCourte,
  urlImageVitrine,
  type Actualite,
} from "@/lib/vitrine";

/** « À venir » / « Terminé » pour un événement daté ; rien pour une simple actualité. */
export function statutActualite(a: Actualite) {
  if (!a.date_evenement) return null;
  return estAVenir(a.date_evenement) ? "a_venir" : "termine";
}

/** Bouton principal d'une actualité, selon qu'elle est à venir ou passée. */
export function actionActualite(
  a: Actualite,
  albumPublie: boolean,
): { texte: string; href: string; externe: boolean } | null {
  const statut = statutActualite(a);
  if (statut === "a_venir")
    return a.lien
      ? { texte: "S'inscrire", href: a.lien, externe: true }
      : { texte: "En savoir plus", href: `/actualites/${a.id}`, externe: false };
  if (a.album_id && albumPublie)
    return {
      texte: "Voir le retour en images",
      href: `/actualites/albums/${a.album_id}`,
      externe: false,
    };
  return null;
}

export function BadgeStatut({ a }: { a: Actualite }) {
  const statut = statutActualite(a);
  if (!statut) return null;
  return statut === "a_venir" ? (
    <span className="bg-neutral-900 px-1.5 py-0.5 text-white">À venir</span>
  ) : (
    <span className="border border-neutral-300 px-1.5 py-0.5 text-neutral-500">
      Terminé
    </span>
  );
}

export function CarteActualite({
  a,
  albumsPublies,
}: {
  a: Actualite;
  albumsPublies?: Set<string>;
}) {
  const image = urlImageVitrine(a.image_cle, 800);
  const date = a.date_evenement
    ? formaterDateCourte(a.date_evenement)
    : formaterDateCourte((a.publie_le ?? a.created_at).slice(0, 10));
  const action = actionActualite(
    a,
    !!a.album_id && !!albumsPublies?.has(a.album_id),
  );
  const details = [a.horaire, a.lieu].filter(Boolean).join(" · ");

  return (
    <article className="group flex h-full flex-col">
      <Link
        href={`/actualites/${a.id}`}
        className="block aspect-[16/10] overflow-hidden bg-neutral-100"
        tabIndex={-1}
        aria-hidden="true"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-end p-4 text-xs uppercase tracking-[0.2em] text-neutral-400">
            {CATEGORIES_ACTUALITE[a.categorie]?.court ?? "Actualité"}
          </div>
        )}
      </Link>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs uppercase tracking-[0.1em] text-neutral-500">
        <BadgeStatut a={a} />
        <span>{CATEGORIES_ACTUALITE[a.categorie]?.court}</span>
        <span aria-hidden="true">·</span>
        <span>{date}</span>
      </p>
      <h3 className="mt-1.5 text-lg font-semibold leading-snug">
        <Link
          href={`/actualites/${a.id}`}
          className="hover:underline hover:underline-offset-4"
        >
          {a.titre}
        </Link>
      </h3>
      {details && <p className="mt-1 text-sm text-neutral-500">{details}</p>}
      {a.resume && (
        <p className="mt-1.5 line-clamp-3 text-sm text-neutral-600">
          {a.resume}
        </p>
      )}
      {action && (
        <div className="mt-auto pt-4">
          <LienAction action={action} />
        </div>
      )}
    </article>
  );
}

export function LienAction({
  action,
  grand,
}: {
  action: { texte: string; href: string; externe: boolean };
  grand?: boolean;
}) {
  const classes = grand
    ? "inline-block bg-neutral-900 px-6 py-3 text-sm font-medium text-white hover:bg-neutral-700"
    : "inline-block border border-neutral-900 px-3 py-1.5 text-sm hover:bg-neutral-900 hover:text-white";
  return action.externe ? (
    <a href={action.href} target="_blank" rel="noreferrer" className={classes}>
      {action.texte} ↗
    </a>
  ) : (
    <Link href={action.href} className={classes}>
      {action.texte} →
    </Link>
  );
}

/** Événements à venir d'abord (le plus proche en premier), puis le reste du plus récent au plus ancien. */
export function trierActualites(liste: Actualite[]) {
  const aVenir = liste
    .filter((a) => estAVenir(a.date_evenement))
    .sort((a, b) => a.date_evenement!.localeCompare(b.date_evenement!));
  const autres = liste
    .filter((a) => !estAVenir(a.date_evenement))
    .sort((a, b) =>
      (b.date_evenement ?? b.publie_le ?? b.created_at).localeCompare(
        a.date_evenement ?? a.publie_le ?? a.created_at,
      ),
    );
  return [...aVenir, ...autres];
}
