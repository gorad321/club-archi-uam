import Link from "next/link";
import {
  detailJournal,
  LIBELLES_ACTION,
  type LigneJournal,
} from "@/lib/journal";

function quand(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ListeJournal({ lignes }: { lignes: LigneJournal[] }) {
  if (lignes.length === 0)
    return <p className="text-sm text-neutral-500">Aucune activité.</p>;
  return (
    <ul className="divide-y divide-neutral-100 border-y border-neutral-200 text-sm">
      {lignes.map((l) => {
        const detail = detailJournal(l);
        return (
          <li key={l.id} className="flex gap-4 py-2.5">
            <span className="w-28 shrink-0 tabular-nums text-neutral-500">
              {quand(l.cree_le)}
            </span>
            <span className="min-w-0">
              <span className="font-medium">{l.acteur_nom ?? "Quelqu'un"}</span>{" "}
              {LIBELLES_ACTION[l.action] ?? l.action}
              {l.travail_titre && (
                <>
                  {" "}
                  ·{" "}
                  {l.travail_id ? (
                    <Link
                      href={`/travaux/${l.travail_id}`}
                      className="underline underline-offset-4"
                    >
                      {l.travail_titre}
                    </Link>
                  ) : (
                    l.travail_titre
                  )}
                </>
              )}
              {detail && (
                <span className="block truncate text-neutral-500">
                  {detail}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
