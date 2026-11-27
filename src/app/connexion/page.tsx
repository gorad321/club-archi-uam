import type { Metadata } from "next";
import { Suspense } from "react";
import { CarteFormulaire, Message } from "@/components/ui";
import { FormulaireConnexion } from "./FormulaireConnexion";

export const metadata: Metadata = { title: "Connexion" };

export default function PageConnexion({
  searchParams,
}: PageProps<"/connexion">) {
  return (
    <Suspense>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/connexion">["searchParams"];
}) {
  const { suivant, bloque, lien } = await searchParams;
  const s =
    typeof suivant === "string" &&
    suivant.startsWith("/") &&
    !suivant.startsWith("//")
      ? suivant
      : "/compte";

  return (
    <CarteFormulaire titre="Connexion">
      <div className="space-y-5">
        {bloque && (
          <Message type="erreur">
            Ce compte a été bloqué par un admin du club.
          </Message>
        )}
        {lien === "invalide" && (
          <Message type="erreur">
            Ce lien est invalide ou a expiré. Reconnecte-toi ou refais une
            demande.
          </Message>
        )}
        <FormulaireConnexion suivant={s} />
      </div>
    </CarteFormulaire>
  );
}
