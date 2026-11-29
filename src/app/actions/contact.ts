"use server";

import { createHash } from "node:crypto";
import { after } from "next/server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { clientService } from "@/lib/supabase/service";
import { prevenirMessageContact } from "@/lib/email";

export type EtatContact = { erreur?: string; succes?: string } | undefined;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PAR_HEURE_PAR_PERSONNE = 3;
const MAX_PAR_HEURE_AU_TOTAL = 30;

const texte = (f: FormData, nom: string, max: number) =>
  String(f.get(nom) ?? "")
    .trim()
    .slice(0, max);

/** Formulaire de contact, ouvert à tous (même sans compte). */
export async function envoyerMessageContact(
  _: EtatContact,
  formData: FormData,
): Promise<EtatContact> {
  const succes =
    "Merci ! Ton message a bien été envoyé. Notre équipe te répondra dans les meilleurs délais.";

  // Champ piège invisible : seuls les robots le remplissent
  if (texte(formData, "site_web", 200)) return { succes };

  const nom = texte(formData, "nom", 120);
  const email = texte(formData, "email", 200);
  const objet = texte(formData, "objet", 200);
  const message = String(formData.get("message") ?? "")
    .trim()
    .slice(0, 5000);
  if (!nom || !email || !objet || !message)
    return { erreur: "Remplis tous les champs." };
  if (!EMAIL.test(email)) return { erreur: "Adresse e-mail invalide." };
  if (message.length < 10)
    return { erreur: "Ton message est un peu court. Ajoute quelques détails." };

  // Adresse IP brouillée : permet de limiter les envois sans la conserver en clair
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "inconnue";
  const empreinte = createHash("sha256")
    .update(`${ip}|${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`)
    .digest("hex")
    .slice(0, 32);

  try {
    const db = clientService();
    const depuis = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const [{ count: parPersonne }, { count: auTotal }] = await Promise.all([
      db
        .from("messages_contact")
        .select("id", { count: "exact", head: true })
        .eq("empreinte", empreinte)
        .gte("cree_le", depuis),
      db
        .from("messages_contact")
        .select("id", { count: "exact", head: true })
        .gte("cree_le", depuis),
    ]);
    if ((parPersonne ?? 0) >= MAX_PAR_HEURE_PAR_PERSONNE)
      return {
        erreur:
          "Tu as déjà envoyé plusieurs messages. Réessaie dans une heure, ou écris-nous directement par e-mail.",
      };
    if ((auTotal ?? 0) >= MAX_PAR_HEURE_AU_TOTAL)
      return {
        erreur:
          "Le formulaire reçoit beaucoup de messages en ce moment. Réessaie un peu plus tard.",
      };

    const { error } = await db
      .from("messages_contact")
      .insert({ nom, email, objet, message, empreinte });
    if (error) throw error;
  } catch (e) {
    console.error("[contact]", e);
    return { erreur: "Envoi impossible pour le moment. Réessaie plus tard." };
  }

  after(() => prevenirMessageContact({ nom, email, objet, message }));
  revalidatePath("/admin", "layout");
  return { succes };
}

// ---------------------------------------------------------------- Admin

export async function basculerMessageTraite(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const traite = formData.get("traite") === "1";
  const supabase = await createClient();
  await supabase.from("messages_contact").update({ traite }).eq("id", id);
  revalidatePath("/admin", "layout");
}

export async function supprimerMessage(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.from("messages_contact").delete().eq("id", id);
  revalidatePath("/admin", "layout");
}
