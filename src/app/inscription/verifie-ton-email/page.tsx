import type { Metadata } from "next";
import Link from "next/link";
import { CarteFormulaire } from "@/components/ui";

export const metadata: Metadata = { title: "Vérifie ta boîte mail" };

export default async function PageVerifieEmail({ searchParams }: PageProps<"/inscription/verifie-ton-email">) {
  const { email } = await searchParams;
  const adresse = typeof email === "string" ? email : null;

  return (
    <CarteFormulaire titre="Vérifie ta boîte mail">
      <div className="space-y-4 text-neutral-700">
        <p>
          Nous avons envoyé un lien de confirmation
          {adresse ? (
            <>
              {" "}à <strong className="text-neutral-900">{adresse}</strong>
            </>
          ) : null}
          . Clique dessus pour activer ton compte.
        </p>
        <p className="text-sm text-neutral-500">
          Rien reçu après quelques minutes ? Regarde dans les spams. Si l&apos;adresse a déjà un compte, aucun nouvel
          email n&apos;est envoyé : essaie plutôt de te connecter.
        </p>
        <Link href="/connexion" className="inline-block text-sm font-medium underline underline-offset-4">
          Aller à la connexion
        </Link>
      </div>
    </CarteFormulaire>
  );
}
