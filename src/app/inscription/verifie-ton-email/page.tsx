import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CarteFormulaire } from "@/components/ui";
import { RenvoyerLien } from "./RenvoyerLien";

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
  const sp = await searchParams;
  const adresse = typeof sp.email === "string" ? sp.email : null;
  const nonConfirme = sp["non-confirme"] === "1";

  return (
    <CarteFormulaire titre="Vérifie ta boîte mail">
      <div className="space-y-4 text-neutral-700">
        {nonConfirme && (
          <p className="border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            Ton compte n&apos;est pas encore activé : il faut d&apos;abord
            cliquer sur le lien reçu par email.
          </p>
        )}
        <p>
          Nous avons envoyé un lien de confirmation
          {adresse ? (
            <>
              {" "}
              à <strong className="text-neutral-900">{adresse}</strong>
            </>
          ) : null}
          . Clique dessus pour activer ton compte. Tant que ce n&apos;est pas
          fait, tu ne peux pas te connecter et ton compte n&apos;apparaît pas sur
          le site.
        </p>
        <p className="text-sm text-neutral-500">
          Rien reçu après quelques minutes ? Regarde dans les spams, ou renvoie
          le lien ci-dessous. Si l&apos;adresse a déjà un compte activé, aucun
          email n&apos;est envoyé : essaie plutôt de te connecter. Une
          inscription non confirmée sous 7 jours est annulée.
        </p>
        <RenvoyerLien email={adresse} />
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
