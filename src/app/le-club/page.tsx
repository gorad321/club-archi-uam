import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ChargementPage, PageTexte } from "@/components/vitrine/PageTexte";
import { urlImageVitrine, type MembreBureau } from "@/lib/vitrine";

export const metadata: Metadata = { title: "Le club" };

export default function PageLeClub() {
  return (
    <Suspense fallback={<ChargementPage />}>
      <PageTexte
        slug="le-club"
        surTitre="Université Amadou Mahtar Mbow"
        apres={<Bureau />}
      />
    </Suspense>
  );
}

async function Bureau() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase
    .from("bureau")
    .select("id, nom, poste, promo, photo_cle, ordre")
    .order("ordre")
    .order("created_at");
  const membres = (data ?? []) as MembreBureau[];
  if (!membres.length) return null;

  return (
    <section className="mt-20 border-t border-neutral-200 pt-12">
      <h2 className="text-2xl font-semibold tracking-tight">Le bureau</h2>
      <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
        {membres.map((m) => {
          const photo = urlImageVitrine(m.photo_cle, 400);
          const initiales = m.nom
            .split(/\s+/)
            .slice(0, 2)
            .map((x) => x[0]?.toUpperCase())
            .join("");
          return (
            <li key={m.id}>
              <div className="aspect-[4/5] overflow-hidden bg-neutral-100">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo}
                    alt={m.nom}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-3xl font-light tracking-widest text-neutral-400">
                    {initiales}
                  </div>
                )}
              </div>
              <p className="mt-3 font-medium">{m.nom}</p>
              <p className="text-sm text-neutral-500">
                {m.poste}
                {m.promo && ` · ${m.promo}`}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
