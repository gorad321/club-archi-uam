import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CarteFormulaire } from "@/components/ui";

export const metadata: Metadata = { title: "Vérifie ta boîte mail" };

type Props = PageProps<"/inscription/verifie-ton-email">;

export default function PageVerifieEmail({ searchParams }: Props) {
  return (
    <Suspense>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: Props["searchParams"];
}) {
  const { email } = await searchParams;
  const adresse = typeof email === "string" ? email : null;

  return (
    <CarteFormulaire titre="Vérifie ta boîte mail">
      <div className="space-y-4 text-neutral-700">
        <p>
          Nous avons envoyé un lien de confirmation
          {adresse ? (
            <>
              {" "}
              à <strong className="text-neutral-900">{adresse}</strong>
            </>
          ) : null}
          . Clique dessus pour activer ton compte.
        </p>
        <p className="text-sm text-neutral-500">
          Rien reçu après quelques minutes ? Regarde dans les spams. Si
          l&apos;adresse a déjà un compte, aucun nouvel email n&apos;est envoyé
          : essaie plutôt de te connecter.
        </p>
        <Link
          href="/connexion"
          className="inline-block text-sm font-medium underline underline-offset-4"
        >
          Aller à la connexion
        </Link>
      </div>
    </CarteFormulaire>
  );
}
