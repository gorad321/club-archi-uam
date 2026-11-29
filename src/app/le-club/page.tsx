import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getProfilCourant } from "@/lib/auth";
import { Markdown } from "@/components/Markdown";
import { Icone } from "@/components/vitrine/Icone";
import {
  COLONNES_BUREAU,
  POLES,
  urlImageVitrine,
  type MembreBureau,
  type Mission,
  type Pole,
} from "@/lib/vitrine";

export const metadata: Metadata = { title: "Le club" };

const SECTIONS = [
  ["qui-sommes-nous", "Qui sommes-nous ?"],
  ["histoire", "Notre histoire"],
  ["missions", "Nos missions"],
  ["organisation", "Notre organisation"],
] as const;

export default function PageLeClub() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-24 pt-16">
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
        Communauté d&apos;Architecture · UAM
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        Le club
      </h1>
      <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-neutral-200 pb-4 text-sm">
        {SECTIONS.map(([ancre, label], i) => (
          <a
            key={ancre}
            href={`#${ancre}`}
            className="text-neutral-600 hover:text-neutral-900"
          >
            <span className="tabular-nums text-neutral-400">0{i + 1}</span>{" "}
            {label}
          </a>
        ))}
      </nav>
      <Suspense
        fallback={<div className="mt-16 h-96 animate-pulse bg-neutral-100" />}
      >
        <Contenu />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  await connection(); // contenu modifiable à tout moment : lu à chaque visite
  const supabase = await createClient();
  const [{ data: pages }, { data: missions }, { data: bureau }, profil] =
    await Promise.all([
      supabase
        .from("pages_vitrine")
        .select("slug, titre, contenu")
        .in("slug", ["le-club", "histoire"]),
      supabase
        .from("missions")
        .select("id, titre, texte, icone, ordre")
        .order("ordre")
        .order("created_at"),
      supabase
        .from("bureau")
        .select(COLONNES_BUREAU)
        .order("ordre")
        .order("created_at"),
      getProfilCourant(),
    ]);
  const admin = profil?.role === "admin";
  const page = (slug: string) => pages?.find((p) => p.slug === slug);
  const quiSommesNous = page("le-club");
  const histoire = page("histoire");
  const membres = (bureau ?? []) as MembreBureau[];
  const parPole = (p: Pole) => membres.filter((m) => m.pole === p);

  return (
    <>
      <Section
        ancre="qui-sommes-nous"
        numero={1}
        etiquette="Qui sommes-nous ?"
        sousEtiquette="À propos de nous"
        titre={quiSommesNous?.titre as string | undefined}
        modifier={admin ? "/admin/vitrine/pages/le-club" : null}
      >
        {quiSommesNous?.contenu && (
          <Markdown texte={quiSommesNous.contenu as string} />
        )}
      </Section>

      <Section
        ancre="histoire"
        numero={2}
        etiquette="Notre histoire"
        titre={histoire?.titre as string | undefined}
        modifier={admin ? "/admin/vitrine/pages/histoire" : null}
      >
        {histoire?.contenu && <Markdown texte={histoire.contenu as string} />}
      </Section>

      <Section
        ancre="missions"
        numero={3}
        etiquette="Nos missions et nos engagements"
        titre="Ce qui nous anime"
        modifier={admin ? "/admin/vitrine/missions" : null}
        large
      >
        {missions?.length ? (
          <ul className="grid gap-px border border-neutral-200 bg-neutral-200 sm:grid-cols-2">
            {(missions as Mission[]).map((m) => (
              <li key={m.id} className="bg-white p-7">
                <Icone nom={m.icone} className="h-7 w-7 text-neutral-900" />
                <h3 className="mt-5 text-lg font-semibold">{m.titre}</h3>
                <p className="mt-2 text-neutral-600">{m.texte}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-neutral-500">Les missions seront bientôt présentées.</p>
        )}
      </Section>

      <Section
        ancre="organisation"
        numero={4}
        etiquette="Notre organisation"
        titre="Bureau exécutif"
        modifier={admin ? "/admin/vitrine/bureau" : null}
        large
      >
        {membres.length === 0 ? (
          <p className="text-neutral-500">Le bureau sera bientôt présenté.</p>
        ) : (
          <div className="space-y-4">
            <BlocPole pole="direction" membres={parPole("direction")} sombre />
            <div className="grid gap-4 lg:grid-cols-2">
              <BlocPole pole="image" membres={parPole("image")} />
              <BlocPole pole="projets" membres={parPole("projets")} />
            </div>
            <BlocPole
              pole="accompagnement"
              membres={parPole("accompagnement")}
            />
          </div>
        )}
      </Section>

      <section className="mt-24 bg-neutral-900 px-8 py-14 text-white sm:px-12">
        <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
          Rejoindre la communauté Archi&apos; !
        </h2>
        <p className="mt-4 max-w-xl text-neutral-300">
          Crée ton compte avec ton adresse @uam.edu.sn pour consulter les
          archives, télécharger les travaux et partager les tiens.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {profil ? (
            <Link
              href="/archives"
              className="bg-white px-6 py-3 text-sm font-medium text-neutral-900 hover:bg-neutral-200"
            >
              Explorer les archives
            </Link>
          ) : (
            <>
              <Link
                href="/inscription"
                className="bg-white px-6 py-3 text-sm font-medium text-neutral-900 hover:bg-neutral-200"
              >
                Créer un compte
              </Link>
              <Link
                href="/connexion"
                className="border border-white px-6 py-3 text-sm font-medium hover:bg-white/10"
              >
                Se connecter
              </Link>
            </>
          )}
        </div>
      </section>
    </>
  );
}

function Section({
  ancre,
  numero,
  etiquette,
  sousEtiquette,
  titre,
  modifier,
  large,
  children,
}: {
  ancre: string;
  numero: number;
  etiquette: string;
  sousEtiquette?: string;
  titre?: string;
  modifier: string | null;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={ancre} className="scroll-mt-24 pt-16">
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <div>
          <p className="text-5xl font-light tabular-nums text-neutral-300">
            0{numero}
          </p>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.15em] text-neutral-500">
            {etiquette}
          </p>
          {modifier && (
            <Link
              href={modifier}
              className="mt-3 inline-block text-xs text-neutral-500 underline underline-offset-4 hover:text-neutral-900"
            >
              Modifier
            </Link>
          )}
        </div>
        <div className={large ? "" : "max-w-3xl"}>
          {sousEtiquette && (
            <p className="text-sm text-neutral-500">{sousEtiquette}</p>
          )}
          {titre && (
            <h2 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">
              {titre}
            </h2>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}

function BlocPole({
  pole,
  membres,
  sombre,
}: {
  pole: Pole;
  membres: MembreBureau[];
  sombre?: boolean;
}) {
  if (!membres.length) return null;
  const { nom, sousTitre } = POLES[pole];
  return (
    <div
      className={
        sombre
          ? "bg-neutral-900 p-6 text-white sm:p-8"
          : "border border-neutral-200 p-6 sm:p-8"
      }
    >
      <h3 className="text-sm font-semibold uppercase tracking-[0.15em]">
        {nom}
      </h3>
      <p
        className={`mt-1 text-sm ${sombre ? "text-neutral-400" : "text-neutral-500"}`}
      >
        {sousTitre}
      </p>
      <ul
        className={`mt-6 grid gap-x-8 gap-y-5 ${
          sombre || pole === "accompagnement"
            ? "sm:grid-cols-3"
            : "sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
        }`}
      >
        {membres.map((m) => (
          <li key={m.id} className="flex items-center gap-3">
            <Portrait membre={m} sombre={sombre} />
            <div className="min-w-0">
              <p className="font-medium leading-snug">{m.nom}</p>
              <p
                className={`text-sm leading-snug ${sombre ? "text-neutral-400" : "text-neutral-500"}`}
              >
                {m.poste}
                {m.promo && ` · ${m.promo}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Portrait({
  membre,
  sombre,
}: {
  membre: MembreBureau;
  sombre?: boolean;
}) {
  const photo = urlImageVitrine(membre.photo_cle, 400);
  const initiales = membre.nom
    .replace(/^(Monsieur|Madame)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("");
  return (
    <div
      className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden text-xs tracking-widest ${
        sombre ? "bg-neutral-800 text-neutral-400" : "bg-neutral-100 text-neutral-500"
      }`}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        initiales
      )}
    </div>
  );
}
