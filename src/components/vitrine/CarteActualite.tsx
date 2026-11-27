import Link from "next/link";
import {
  estAVenir,
  formaterDateEvenement,
  urlImageVitrine,
  type Actualite,
} from "@/lib/vitrine";

export function CarteActualite({ a }: { a: Actualite }) {
  const image = urlImageVitrine(a.image_cle, 800);
  const aVenir = estAVenir(a.date_evenement);
  const date = a.date_evenement
    ? formaterDateEvenement(a.date_evenement)
    : new Date(a.publie_le ?? a.created_at).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
  return (
    <Link href={`/actualites/${a.id}`} className="group block">
      <div className="aspect-[16/10] overflow-hidden bg-neutral-100">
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
            {a.date_evenement ? "Événement" : "Actualité"}
          </div>
        )}
      </div>
      <p className="mt-3 text-xs uppercase tracking-[0.12em] text-neutral-500">
        {aVenir && (
          <span className="mr-2 bg-neutral-900 px-1.5 py-0.5 text-white">
            À venir
          </span>
        )}
        {date}
      </p>
      <h3 className="mt-1.5 text-lg font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">
        {a.titre}
      </h3>
      {a.resume && (
        <p className="mt-1.5 line-clamp-3 text-sm text-neutral-600">
          {a.resume}
        </p>
      )}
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
