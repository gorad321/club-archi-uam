"use server";

import { revalidatePath } from "next/cache";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nettoyer } from "@/lib/nettoyage";
import { formaterTaille } from "@/lib/fichiers";

/**
 * Actions de l'espace admin. Chaque action revérifie que la personne est admin ;
 * la base refuse de toute façon (RLS + triggers) si ce n'est pas le cas.
 */

export type EtatAction = { erreur?: string; succes?: string } | undefined;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function messageBase(message: string | undefined, defaut: string) {
  if (!message) return defaut;
  if (message.includes("rétrograder ni se bloquer"))
    return "Tu ne peux pas te rétrograder ni te bloquer toi-même.";
  if (message.includes("duplicate key") || message.includes("unique"))
    return "Ce nom existe déjà.";
  return defaut;
}

function rafraichirAdmin() {
  revalidatePath("/admin", "layout");
  revalidatePath("/mes-travaux");
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- Travaux

export async function validerTravail(formData: FormData): Promise<void> {
  const admin = await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase
    .from("travaux")
    .update({
      statut: "valide",
      motif_refus: null,
      valide_le: new Date().toISOString(),
      valide_par: admin.id,
    })
    .eq("id", id);
  rafraichirAdmin();
}

export async function refuserTravail(
  _: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const motif = String(formData.get("motif") ?? "").trim();
  if (!UUID.test(id)) return { erreur: "Travail introuvable." };
  if (motif.length < 5)
    return {
      erreur: "Explique en quelques mots pourquoi (au moins 5 caractères).",
    };
  if (motif.length > 500)
    return { erreur: "Motif trop long (500 caractères max)." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("travaux")
    .update({
      statut: "refuse",
      motif_refus: motif,
      valide_le: null,
      valide_par: null,
    })
    .eq("id", id);
  if (error) return { erreur: "Impossible d'enregistrer le refus." };
  rafraichirAdmin();
  return { succes: "Travail refusé." };
}

export async function remettreEnAttente(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase
    .from("travaux")
    .update({
      statut: "en_attente",
      motif_refus: null,
      valide_le: null,
      valide_par: null,
    })
    .eq("id", id);
  rafraichirAdmin();
}

// ---------------------------------------------------------------- Comptes

export async function changerRole(
  _: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!UUID.test(id) || !["admin", "membre", "externe"].includes(role))
    return { erreur: "Valeur invalide." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", id);
  if (error)
    return {
      erreur: messageBase(error.message, "Impossible de changer le rôle."),
    };
  rafraichirAdmin();
  return { succes: "Rôle mis à jour." };
}

export async function changerStatutCompte(
  _: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");
  if (!UUID.test(id) || !["actif", "bloque"].includes(statut))
    return { erreur: "Valeur invalide." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ statut })
    .eq("id", id);
  if (error)
    return {
      erreur: messageBase(error.message, "Impossible de changer le statut."),
    };
  rafraichirAdmin();
  return {
    succes: statut === "bloque" ? "Compte bloqué." : "Compte débloqué.",
  };
}

// ---------------------------------------------------------------- Tags

export async function creerTag(
  _: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  await exigerAdmin();
  const nom = String(formData.get("nom") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (nom.length < 2 || nom.length > 40)
    return { erreur: "Le nom doit faire entre 2 et 40 caractères." };
  const supabase = await createClient();
  const { error } = await supabase.from("tags").insert({ nom });
  if (error)
    return {
      erreur: messageBase(error.message, "Impossible de créer le tag."),
    };
  rafraichirAdmin();
  return { succes: `Tag « ${nom} » ajouté.` };
}

export async function renommerTag(
  _: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const nom = String(formData.get("nom") ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!UUID.test(id)) return { erreur: "Tag introuvable." };
  if (nom.length < 2 || nom.length > 40)
    return { erreur: "Entre 2 et 40 caractères." };
  const supabase = await createClient();
  const { error } = await supabase.from("tags").update({ nom }).eq("id", id);
  if (error)
    return { erreur: messageBase(error.message, "Impossible de renommer.") };
  rafraichirAdmin();
  return { succes: "Renommé." };
}

export async function supprimerTag(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.from("tags").delete().eq("id", id);
  rafraichirAdmin();
}

// ---------------------------------------------------------------- Nettoyage

export async function nettoyerMaintenant(): Promise<EtatAction> {
  await exigerAdmin();
  try {
    const b = await nettoyer();
    rafraichirAdmin();
    return {
      succes: `Nettoyage terminé : ${b.travaux} travail(aux) et ${b.fichiers} fichier(s) de la corbeille supprimés, ${b.orphelins} envoi(s) orphelin(s) effacé(s), ${b.inscriptionsExpirees} inscription(s) jamais confirmée(s) retirée(s). ${formaterTaille(b.octetsLiberes)} libérés.`,
    };
  } catch (e) {
    console.error("[nettoyerMaintenant]", e);
    return {
      erreur:
        "Le nettoyage a échoué. Vérifie que SUPABASE_SERVICE_ROLE_KEY est bien dans .env.local.",
    };
  }
}
