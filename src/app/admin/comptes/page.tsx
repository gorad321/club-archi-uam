import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LigneCompte } from "./LigneCompte";

export const metadata: Metadata = { title: "Comptes" };

const FILTRES = [
  { cle: "", label: "Tous" },
  { cle: "role=admin", label: "Admins" },
  { cle: "role=membre", label: "Membres" },
  { cle: "role=externe", label: "Externes" },
  { cle: "statut=bloque", label: "Bloqués" },
];

export default function PageComptes({
  searchParams,
}: PageProps<"/admin/comptes">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-neutral-100" />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({
  searchParams,
}: {
  searchParams: PageProps<"/admin/comptes">["searchParams"];
}) {
  const moi = await exigerAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const role =
    typeof sp.role === "string" &&
    ["admin", "membre", "externe"].includes(sp.role)
      ? sp.role
      : null;
  const statut = sp.statut === "bloque" ? "bloque" : null;
  const filtreActif = role ? `role=${role}` : statut ? "statut=bloque" : "";

  const supabase = await createClient();
  let requete = supabase
    .from("profiles")
    .select("id, email, nom_complet, annee_etude, role, statut, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (role) requete = requete.eq("role", role);
  if (statut) requete = requete.eq("statut", statut);
  if (q) {
    const motif = `%${q.replace(/[%_,()]/g, " ")}%`;
    requete = requete.or(`nom_complet.ilike.${motif},email.ilike.${motif}`);
  }
  const { data: comptes } = await requete;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {FILTRES.map((f) => (
            <Link
              key={f.cle}
              href={`/admin/comptes${f.cle ? `?${f.cle}` : ""}`}
              className={`border px-3 py-1.5 text-sm ${
                f.cle === filtreActif
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-300 hover:border-neutral-900"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form className="flex gap-2">
          {role && <input type="hidden" name="role" value={role} />}
          {statut && <input type="hidden" name="statut" value={statut} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="Rechercher un nom ou un email"
            className="w-64 border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-900"
          />
          <button
            type="submit"
            className="bg-neutral-900 px-4 py-2 text-sm text-white"
          >
            Chercher
          </button>
        </form>
      </div>

      <p className="mt-6 text-sm text-neutral-500">
        {comptes?.length ?? 0} compte(s). Le rôle change dès qu&apos;il est
        choisi dans la liste. Un compte bloqué est déconnecté immédiatement.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-300 text-xs uppercase tracking-[0.1em] text-neutral-500">
              <th className="py-2 pr-4 font-medium">Personne</th>
              <th className="py-2 pr-4 font-medium">Année</th>
              <th className="py-2 pr-4 font-medium">Rôle</th>
              <th className="py-2 pr-4 font-medium">Accès</th>
              <th className="py-2 font-medium">Inscrit le</th>
            </tr>
          </thead>
          <tbody>
            {(comptes ?? []).map((c) => (
              <LigneCompte
                key={`${c.id}-${c.role}-${c.statut}`}
                compte={c}
                estMoi={c.id === moi.id}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
