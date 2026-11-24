import type { Metadata } from "next";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Espace admin" };

export default async function PageAdmin() {
  const profil = await exigerAdmin();
  const supabase = await createClient();

  // Simple vérification que l'admin voit bien tous les profils (RLS)
  const { count: total } = await supabase.from("profiles").select("*", { count: "exact", head: true });
  const { count: membres } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("role", "membre");
  const { count: externes } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("role", "externe");

  const stats = [
    { label: "Comptes", valeur: total ?? 0 },
    { label: "Membres UAM", valeur: membres ?? 0 },
    { label: "Comptes externes", valeur: externes ?? 0 },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-16">
      <p className="text-xs uppercase tracking-[0.15em] text-neutral-500">Espace admin</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Bonjour {profil.nom_complet.split(" ")[0]}</h1>
      <p className="mt-2 text-neutral-600">
        La validation des travaux, la gestion des comptes et des tags arriveront aux prochaines étapes.
      </p>

      <Link
        href="/admin/test-envoi"
        className="mt-8 inline-block border border-neutral-900 px-4 py-2.5 text-sm font-medium hover:bg-neutral-100"
      >
        Tester l&apos;envoi de fichiers →
      </Link>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="border border-neutral-200 p-6">
            <p className="text-sm text-neutral-500">{s.label}</p>
            <p className="mt-2 text-4xl font-semibold tabular-nums">{s.valeur}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
