import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import { Markdown } from "@/components/Markdown";
import type { Coordonnees } from "@/lib/vitrine";
import { FormulaireContact } from "./FormulaireContact";

export const metadata: Metadata = { title: "Contact" };

export default function PageContact() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-24 pt-16">
      <Suspense
        fallback={<div className="h-96 animate-pulse bg-neutral-100" />}
      >
        <Contenu />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  await connection(); // contenu modifiable à tout moment : lu à chaque visite
  const supabase = await createClient();
  const [{ data: page }, { data: coord }, profil] = await Promise.all([
    supabase
      .from("pages_vitrine")
      .select("titre, contenu")
      .eq("slug", "contact")
      .maybeSingle(),
    supabase
      .from("coordonnees")
      .select("telephone, email, localisation")
      .maybeSingle(),
    getProfilCourant(),
  ]);
  const c = (coord ?? {}) as Partial<Coordonnees>;
  const admin = profil?.role === "admin";

  const lignes = [
    c.telephone && {
      label: "Téléphone",
      valeur: c.telephone,
      href: `tel:${c.telephone.replace(/[^\d+]/g, "")}`,
    },
    c.email && { label: "E-mail", valeur: c.email, href: `mailto:${c.email}` },
    c.localisation && { label: "Localisation", valeur: c.localisation },
  ].filter(Boolean) as { label: string; valeur: string; href?: string }[];

  return (
    <div className="grid gap-16 lg:grid-cols-[1fr_1.2fr]">
      <section>
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
          Nos coordonnées
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          {(page?.titre as string | undefined) ?? "Restons en contact !"}
        </h1>
        {page?.contenu && (
          <div className="mt-6">
            <Markdown texte={page.contenu as string} />
          </div>
        )}
        {lignes.length > 0 && (
          <dl className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
            {lignes.map((l) => (
              <div key={l.label} className="py-4">
                <dt className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                  {l.label}
                </dt>
                <dd className="mt-1 text-lg">
                  {l.href ? (
                    <a
                      href={l.href}
                      className="underline-offset-4 hover:underline"
                    >
                      {l.valeur}
                    </a>
                  ) : (
                    l.valeur
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {admin && (
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-500">
            <Link
              href="/admin/vitrine/coordonnees"
              className="underline underline-offset-4 hover:text-neutral-900"
            >
              Modifier les coordonnées
            </Link>
            <Link
              href="/admin/vitrine/pages/contact"
              className="underline underline-offset-4 hover:text-neutral-900"
            >
              Modifier le texte
            </Link>
            <Link
              href="/admin/messages"
              className="underline underline-offset-4 hover:text-neutral-900"
            >
              Messages reçus
            </Link>
          </div>
        )}
      </section>

      <section className="lg:border-l lg:border-neutral-200 lg:pl-16">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Une question ? Écrivez-nous !
        </h2>
        <p className="mt-4 text-neutral-600">
          Vous avez une question, une suggestion, une ressource à partager ou
          souhaitez simplement échanger avec notre équipe ? Notre équipe est à
          votre écoute. Remplissez le formulaire ci-dessous et nous vous
          répondrons dans les meilleurs délais.
        </p>
        <div className="relative mt-8">
          <FormulaireContact
            nomParDefaut={profil?.nom_complet ?? ""}
            emailParDefaut={profil?.email ?? ""}
          />
        </div>
      </section>
    </div>
  );
}
