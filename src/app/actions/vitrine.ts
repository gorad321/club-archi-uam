"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { b2, bucketB2 } from "@/lib/b2";
import { CLE_IMAGE_VITRINE, estSlugPage, PAGES_VITRINE } from "@/lib/vitrine";

/**
 * Actions de la vitrine (admins seulement). La base refuse de toute façon
 * les écritures des non-admins (RLS) et note chaque modification dans le journal.
 */

export type EtatVitrine = { erreur?: string; succes?: string } | undefined;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TAILLE_MAX_IMAGE = 4 * 1024 * 1024; // le navigateur réduit l'image avant l'envoi

function texte(f: FormData, nom: string, max: number) {
  return String(f.get(nom) ?? "")
    .trim()
    .slice(0, max);
}

function rafraichirVitrine() {
  revalidatePath("/", "layout");
}

async function supprimerImage(cle: string | null | undefined) {
  if (!cle || !CLE_IMAGE_VITRINE.test(cle)) return;
  await b2()
    .send(new DeleteObjectCommand({ Bucket: bucketB2(), Key: cle }))
    .catch((e) => console.error("[vitrine] suppression image", cle, e));
}

/** Clé d'image venant du formulaire : vide, ou une image de la vitrine. */
function cleImage(f: FormData, nom: string): string | null | "invalide" {
  const v = String(f.get(nom) ?? "");
  if (!v) return null;
  return CLE_IMAGE_VITRINE.test(v) ? v : "invalide";
}

// ---------------------------------------------------------------- Images

/** Reçoit une image (déjà réduite par le navigateur), la convertit en WebP et la range dans Backblaze. */
export async function envoyerImageVitrine(
  formData: FormData,
): Promise<{ cle?: string; erreur?: string }> {
  await exigerAdmin();
  const fichier = formData.get("image");
  if (!(fichier instanceof File) || fichier.size === 0)
    return { erreur: "Aucune image reçue." };
  if (fichier.size > TAILLE_MAX_IMAGE)
    return { erreur: "Image trop lourde (4 Mo maximum après réduction)." };
  try {
    const image = await sharp(Buffer.from(await fichier.arrayBuffer()))
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
    const cle = `vitrine/${crypto.randomUUID()}.webp`;
    await b2().send(
      new PutObjectCommand({
        Bucket: bucketB2(),
        Key: cle,
        Body: image,
        ContentType: "image/webp",
      }),
    );
    return { cle };
  } catch (e) {
    console.error("[vitrine] envoi image", e);
    return {
      erreur: "Ce fichier n'est pas une image lisible (JPG, PNG ou WebP).",
    };
  }
}

// ---------------------------------------------------------------- Pages

export async function modifierPage(
  _: EtatVitrine,
  formData: FormData,
): Promise<EtatVitrine> {
  await exigerAdmin();
  const slug = String(formData.get("slug") ?? "");
  if (!estSlugPage(slug)) return { erreur: "Page introuvable." };
  const titre = texte(formData, "titre", 120);
  const contenu = String(formData.get("contenu") ?? "").slice(0, 50000);
  if (!titre) return { erreur: "Le titre est obligatoire." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("pages_vitrine")
    .update({ titre, contenu })
    .eq("slug", slug);
  if (error) return { erreur: "Enregistrement impossible. Réessaie." };
  rafraichirVitrine();
  return {
    succes: `Page enregistrée. Elle est visible sur ${PAGES_VITRINE[slug].chemin}.`,
  };
}

// ---------------------------------------------------------------- Bureau

export async function enregistrerMembreBureau(
  _: EtatVitrine,
  formData: FormData,
): Promise<EtatVitrine> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const nom = texte(formData, "nom", 120);
  const poste = texte(formData, "poste", 120);
  const promo = texte(formData, "promo", 60) || null;
  const photo = cleImage(formData, "photo_cle");
  if (!nom || !poste)
    return { erreur: "Le nom et le poste sont obligatoires." };
  if (photo === "invalide") return { erreur: "Photo invalide." };

  const supabase = await createClient();
  if (id) {
    if (!UUID.test(id)) return { erreur: "Membre introuvable." };
    const { data: avant } = await supabase
      .from("bureau")
      .select("photo_cle")
      .eq("id", id)
      .maybeSingle();
    const { error } = await supabase
      .from("bureau")
      .update({ nom, poste, promo, photo_cle: photo })
      .eq("id", id);
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
    if (avant?.photo_cle && avant.photo_cle !== photo)
      await supprimerImage(avant.photo_cle as string);
  } else {
    const { data: dernier } = await supabase
      .from("bureau")
      .select("ordre")
      .order("ordre", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase.from("bureau").insert({
      nom,
      poste,
      promo,
      photo_cle: photo,
      ordre: ((dernier?.ordre as number | undefined) ?? 0) + 1,
    });
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
  }
  rafraichirVitrine();
  return { succes: id ? "Membre modifié." : "Membre ajouté." };
}

export async function supprimerMembreBureau(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("bureau")
    .delete()
    .eq("id", id)
    .select("photo_cle")
    .maybeSingle();
  await supprimerImage(data?.photo_cle as string | null);
  rafraichirVitrine();
}

export async function deplacerMembreBureau(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const sens = formData.get("sens") === "haut" ? -1 : 1;
  const supabase = await createClient();
  const { data } = await supabase
    .from("bureau")
    .select("id, ordre")
    .order("ordre")
    .order("created_at");
  const liste = (data ?? []) as { id: string; ordre: number }[];
  const i = liste.findIndex((m) => m.id === id);
  const j = i + sens;
  if (i < 0 || j < 0 || j >= liste.length) return;
  [liste[i], liste[j]] = [liste[j], liste[i]];
  // Renumérote proprement (1, 2, 3…) ; seules les lignes qui changent sont écrites
  await Promise.all(
    liste.map((m, k) =>
      m.ordre === k + 1
        ? null
        : supabase
            .from("bureau")
            .update({ ordre: k + 1 })
            .eq("id", m.id),
    ),
  );
  rafraichirVitrine();
}

// ---------------------------------------------------------------- Actualités

export async function enregistrerActualite(
  _: EtatVitrine,
  formData: FormData,
): Promise<EtatVitrine> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const titre = texte(formData, "titre", 200);
  const resume = texte(formData, "resume", 400) || null;
  const contenu = String(formData.get("contenu") ?? "").slice(0, 50000);
  const lieu = texte(formData, "lieu", 200) || null;
  const date = String(formData.get("date_evenement") ?? "");
  const publie = formData.get("publie") === "on";
  const image = cleImage(formData, "image_cle");
  if (!titre) return { erreur: "Le titre est obligatoire." };
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return { erreur: "Date invalide." };
  if (image === "invalide") return { erreur: "Image invalide." };

  const valeurs = {
    titre,
    resume,
    contenu,
    lieu,
    date_evenement: date || null,
    publie,
    image_cle: image,
  };
  const supabase = await createClient();
  let nouvelId = id;
  if (id) {
    if (!UUID.test(id)) return { erreur: "Actualité introuvable." };
    const { data: avant } = await supabase
      .from("actualites")
      .select("image_cle")
      .eq("id", id)
      .maybeSingle();
    const { error } = await supabase
      .from("actualites")
      .update(valeurs)
      .eq("id", id);
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
    if (avant?.image_cle && avant.image_cle !== image)
      await supprimerImage(avant.image_cle as string);
  } else {
    const { data, error } = await supabase
      .from("actualites")
      .insert(valeurs)
      .select("id")
      .single();
    if (error || !data)
      return { erreur: "Enregistrement impossible. Réessaie." };
    nouvelId = data.id as string;
  }
  rafraichirVitrine();
  if (!id) redirect(`/admin/vitrine/actualites/${nouvelId}?cree=1`);
  return {
    succes: publie
      ? "Actualité enregistrée et publiée."
      : "Brouillon enregistré (invisible pour les visiteurs).",
  };
}

export async function supprimerActualite(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("actualites")
    .delete()
    .eq("id", id)
    .select("image_cle")
    .maybeSingle();
  await supprimerImage(data?.image_cle as string | null);
  rafraichirVitrine();
  redirect("/admin/vitrine");
}
