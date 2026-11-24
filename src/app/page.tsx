import Link from "next/link";
import { getProfilCourant } from "@/lib/auth";

export default async function Accueil() {
  const profil = await getProfilCourant();

  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Université Amadou Mahtar Mbow</p>
      <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
        Les travaux de la filière architecture, réunis au même endroit.
      </h1>
      <p className="mt-6 max-w-xl text-lg text-neutral-600">
        Plans, maquettes 3D, cartes et rendus : stockés, classés et faciles à retrouver. La vitrine complète arrive
        bientôt.
      </p>
      <div className="mt-10 flex gap-3">
        {profil ? (
          <Link href="/compte" className="bg-neutral-900 px-6 py-3 text-sm font-medium text-white hover:bg-neutral-700">
            Mon compte
          </Link>
        ) : (
          <>
            <Link href="/inscription" className="bg-neutral-900 px-6 py-3 text-sm font-medium text-white hover:bg-neutral-700">
              Créer un compte
            </Link>
            <Link href="/connexion" className="border border-neutral-900 px-6 py-3 text-sm font-medium hover:bg-neutral-100">
              Se connecter
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
