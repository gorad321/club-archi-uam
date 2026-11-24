import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "membre" | "externe";

export type Profil = {
  id: string;
  email: string;
  nom_complet: string;
  annee_etude: string | null;
  role: Role;
  statut: "actif" | "bloque";
  badge_enseignant: boolean;
  created_at: string;
};

export const ANNEES_ETUDE = ["L1", "L2", "L3", "M1", "M2", "Autre"] as const;

export const LIBELLES_ROLE: Record<Role, string> = {
  admin: "Admin",
  membre: "Membre",
  externe: "Compte externe",
};

/** Profil de la personne connectée (ou null). Mis en cache pour la requête. */
export const getProfilCourant = cache(async (): Promise<Profil | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, email, nom_complet, annee_etude, role, statut, badge_enseignant, created_at")
    .eq("id", user.id)
    .single();

  if (!data || data.statut === "bloque") return null;
  return data as Profil;
});

export async function exigerConnexion(suivant = "/compte") {
  const profil = await getProfilCourant();
  if (!profil) redirect(`/connexion?suivant=${encodeURIComponent(suivant)}`);
  return profil;
}

export async function exigerAdmin() {
  const profil = await exigerConnexion("/admin");
  if (profil.role !== "admin") redirect("/");
  return profil;
}
