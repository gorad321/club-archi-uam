import Link from "next/link";
import { Suspense } from "react";
import { getProfilCourant } from "@/lib/auth";
import { deconnexion } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { MenuCompte } from "./MenuCompte";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="whitespace-nowrap text-[15px] font-semibold uppercase tracking-[0.18em]"
          >
            Club Architecture{" "}
            <span className="font-normal text-neutral-500">UAM</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm lg:flex">
            {[
              ["/galerie", "Galerie"],
              ["/le-club", "Le club"],
              ["/actualites", "Actualités"],
              ["/contact", "Contact"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="text-neutral-700 hover:text-neutral-900"
              >
                {label}
              </Link>
            ))}
          </nav>
          <Link
            href="/galerie"
            className="hidden text-sm text-neutral-700 hover:text-neutral-900 sm:block lg:hidden"
          >
            Galerie
          </Link>
        </div>

        <Suspense fallback={<nav className="h-9" />}>
          <NavCompte />
        </Suspense>
      </div>
    </header>
  );
}

async function NavCompte() {
  const profil = await getProfilCourant();
  let enAttente = 0;
  if (profil?.role === "admin") {
    const supabase = await createClient();
    const { count } = await supabase
      .from("travaux")
      .select("*", { count: "exact", head: true })
      .eq("statut", "en_attente");
    enAttente = count ?? 0;
  }

  if (!profil) {
    return (
      <nav className="flex items-center gap-5 text-sm">
        <Link
          href="/galerie"
          className="text-neutral-700 hover:text-neutral-900 sm:hidden"
        >
          Galerie
        </Link>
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
      </nav>
    );
  }

  return (
    <nav className="flex items-center gap-5 text-sm">
      {profil.role !== "externe" && (
        <Link
          href="/travaux/nouveau"
          className="hidden bg-neutral-900 px-4 py-2 text-white hover:bg-neutral-700 md:inline-block"
        >
          Proposer un travail
        </Link>
      )}
      {profil.role === "admin" && (
        <Link
          href="/admin"
          className="inline-flex items-center text-neutral-700 hover:text-neutral-900"
        >
          Admin
          {enAttente > 0 && (
            <span
              className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white"
              title={`${enAttente} travail(aux) à valider`}
            >
              {enAttente}
            </span>
          )}
        </Link>
      )}
      <MenuCompte
        nom={profil.nom_complet || "Mon compte"}
        membre={profil.role !== "externe"}
      >
        <form action={deconnexion}>
          <button
            type="submit"
            className="block w-full px-4 py-2.5 text-left text-neutral-600 hover:bg-neutral-50"
          >
            Déconnexion
          </button>
        </form>
      </MenuCompte>
    </nav>
  );
}
