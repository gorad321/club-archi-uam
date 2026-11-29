"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ANNEES_ETUDE } from "@/lib/auth";

export type EtatFormulaire = { erreur?: string; succes?: string } | undefined;

async function getOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL?.trim())
    return process.env.NEXT_PUBLIC_SITE_URL.trim().replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto =
    h.get("x-forwarded-proto") ??
    (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** N'accepte que des chemins internes, pour éviter les redirections vers un autre site. */
function cheminSur(
  suivant: FormDataEntryValue | string | null,
  defaut = "/compte",
) {
  const s = typeof suivant === "string" ? suivant : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : defaut;
}

function traduireErreur(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "Email ou mot de passe incorrect.";
  if (m.includes("email not confirmed"))
    return "Ton email n'est pas encore confirmé. Ouvre le lien reçu par email.";
  if (m.includes("password should be at least") || m.includes("weak password"))
    return "Mot de passe trop faible : au moins 8 caractères.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Trop de tentatives. Réessaie dans quelques minutes.";
  if (m.includes("same password") || m.includes("different from the old"))
    return "Le nouveau mot de passe doit être différent de l'ancien.";
  console.error("[auth] erreur non traduite :", message);
  return "Une erreur est survenue. Réessaie.";
}

export async function inscription(
  _: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const nom = String(formData.get("nom_complet") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  const annee = String(formData.get("annee_etude") ?? "");

  if (nom.length < 2) return { erreur: "Indique ton nom complet." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { erreur: "Adresse email invalide." };
  if (motDePasse.length < 8)
    return { erreur: "Le mot de passe doit faire au moins 8 caractères." };
  if (motDePasse !== confirmation)
    return { erreur: "Les deux mots de passe ne correspondent pas." };
  if (annee && !(ANNEES_ETUDE as readonly string[]).includes(annee))
    return { erreur: "Année d'étude invalide." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password: motDePasse,
    options: {
      data: { nom_complet: nom, annee_etude: annee || null },
      emailRedirectTo: `${await getOrigin()}/auth/callback?suivant=/compte`,
    },
  });

  if (error) return { erreur: traduireErreur(error.message) };
  redirect(`/inscription/verifie-ton-email?email=${encodeURIComponent(email)}`);
}

/** Renvoie le lien de confirmation d'inscription. */
export async function renvoyerConfirmation(
  _: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { erreur: "Adresse email invalide." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${await getOrigin()}/auth/callback?suivant=/compte`,
    },
  });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("security purposes") || m.includes("rate limit"))
      return {
        erreur:
          "Un email vient déjà d'être envoyé. Attends une minute avant de redemander.",
      };
    return { erreur: traduireErreur(error.message) };
  }
  // Même message que le compte existe ou non (ne révèle pas qui est inscrit)
  return {
    succes:
      "C'est fait. Si cette adresse attend une confirmation, un nouveau lien vient d'y être envoyé.",
  };
}

export async function connexion(
  _: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const suivant = cheminSur(formData.get("suivant"));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: motDePasse,
  });
  if (error) {
    // Email pas encore confirmé : on propose de renvoyer le lien
    if (error.message.toLowerCase().includes("email not confirmed"))
      redirect(
        `/inscription/verifie-ton-email?email=${encodeURIComponent(email)}&non-confirme=1`,
      );
    return { erreur: traduireErreur(error.message) };
  }

  const { data: profil } = await supabase
    .from("profiles")
    .select("statut")
    .eq("id", data.user.id)
    .single();

  if (profil?.statut === "bloque") {
    await supabase.auth.signOut();
    return { erreur: "Ce compte a été bloqué par un admin du club." };
  }

  revalidatePath("/", "layout");
  redirect(suivant);
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function demanderReinitialisation(
  _: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!email) return { erreur: "Indique ton email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await getOrigin()}/auth/callback?suivant=/reinitialiser-mot-de-passe`,
  });
  if (error && !error.message.toLowerCase().includes("not found"))
    return { erreur: traduireErreur(error.message) };

  // Même message que le compte existe ou non (ne révèle pas qui est inscrit)
  return {
    succes:
      "Si un compte existe avec cette adresse, un lien de réinitialisation vient d'être envoyé.",
  };
}

export async function reinitialiserMotDePasse(
  _: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const motDePasse = String(formData.get("mot_de_passe") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  if (motDePasse.length < 8)
    return { erreur: "Le mot de passe doit faire au moins 8 caractères." };
  if (motDePasse !== confirmation)
    return { erreur: "Les deux mots de passe ne correspondent pas." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return { erreur: "Lien expiré. Refais une demande de réinitialisation." };

  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  if (error) return { erreur: traduireErreur(error.message) };

  redirect("/compte?mot_de_passe=modifie");
}

export async function modifierProfil(
  _: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const nom = String(formData.get("nom_complet") ?? "").trim();
  const annee = String(formData.get("annee_etude") ?? "");
  if (nom.length < 2) return { erreur: "Indique ton nom complet." };
  if (annee && !(ANNEES_ETUDE as readonly string[]).includes(annee))
    return { erreur: "Année d'étude invalide." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  // Seuls ces deux champs sont envoyés ; la base refuse de toute façon le reste.
  const { error } = await supabase
    .from("profiles")
    .update({ nom_complet: nom, annee_etude: annee || null })
    .eq("id", user.id);

  if (error) return { erreur: "Impossible d'enregistrer. Réessaie." };
  revalidatePath("/", "layout");
  return { succes: "Profil mis à jour." };
}
