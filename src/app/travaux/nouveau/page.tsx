import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerConnexion } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ChargeurFormulaire } from "./ChargeurFormulaire";

export const metadata: Metadata = { title: "Proposer un travail" };

export default function PageNouveauTravail() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14">
      <p className="text-xs uppercase tracking-[0.15em] text-neutral-500">
        Contribuer
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        Proposer un travail
      </h1>
      <p className="mt-2 max-w-2xl text-neutral-600">
        Ajoute tes plans, maquettes, cartes, rendus ou documents. Les fichiers
        partent pendant que tu remplis le formulaire.
      </p>
      <div className="mt-10">
        <Suspense
          fallback={<div className="h-96 animate-pulse bg-neutral-100" />}
        >
          <Contenu />
        </Suspense>
      </div>
    </div>
  );
}

async function Contenu() {
  const profil = await exigerConnexion("/travaux/nouveau");

  if (profil.role === "externe") {
    return (
      <div className="max-w-xl border border-neutral-200 p-6">
        <p className="font-medium">Réservé aux membres UAM</p>
        <p className="mt-2 text-sm text-neutral-600">
          Proposer un travail nécessite un compte avec une adresse @uam.edu.sn.
          Ton compte externe te permet de consulter les travaux validés.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm underline underline-offset-4"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: tags } = await supabase
    .from("tags")
    .select("id, nom")
    .order("nom");

  return (
    <ChargeurFormulaire
      tags={tags ?? []}
      anneeParDefaut={profil.annee_etude}
      estAdmin={profil.role === "admin"}
    />
  );
}
