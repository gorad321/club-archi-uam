import Link from "next/link";
import { Suspense } from "react";
import { getProfilCourant } from "@/lib/auth";
import { deconnexion } from "@/app/actions/auth";

export function Header() {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="text-[15px] font-semibold uppercase tracking-[0.18em]"
        >
          Club Architecture{" "}
          <span className="font-normal text-neutral-500">UAM</span>
        </Link>

        <Suspense fallback={<nav className="h-9" />}>
          <NavCompte />
        </Suspense>
      </div>
    </header>
  );
}

async function NavCompte() {
  const profil = await getProfilCourant();
  return (
    <nav className="flex items-center gap-6 text-sm">
      {profil ? (
        <>
          {profil.role === "admin" && (
            <Link
              href="/admin"
              className="text-neutral-700 hover:text-neutral-900"
            >
              Admin
            </Link>
          )}
          <Link
            href="/compte"
            className="text-neutral-700 hover:text-neutral-900"
          >
            {profil.nom_complet || "Mon compte"}
          </Link>
          <form action={deconnexion}>
            <button
              type="submit"
              className="text-neutral-500 hover:text-neutral-900"
            >
              Déconnexion
            </button>
          </form>
        </>
      ) : (
        <>
          <Link
            href="/connexion"
            className="text-neutral-700 hover:text-neutral-900"
          >
            Connexion
          </Link>
          <Link
            href="/inscription"
            className="bg-neutral-900 px-4 py-2 text-white hover:bg-neutral-700"
          >
            Inscription
          </Link>
        </>
      )}
    </nav>
  );
}
