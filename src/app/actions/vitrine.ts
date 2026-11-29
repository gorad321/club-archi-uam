"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { b2, bucketB2 } from "@/lib/b2";
import {
  CLE_IMAGE_VITRINE,
  estCategorieActualite,
  estIconeMission,
  estPole,
  estSlugPage,
  PAGES_VITRINE,
} from "@/lib/vitrine";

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
  const pole = String(formData.get("pole") ?? "");
  const photo = cleImage(formData, "photo_cle");
  if (!nom || !poste)
    return { erreur: "Le nom et le poste sont obligatoires." };
  if (!estPole(pole)) return { erreur: "Choisis un pôle." };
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
      .update({ nom, poste, promo, pole, photo_cle: photo })
      .eq("id", id);
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
    if (avant?.photo_cle && avant.photo_cle !== photo)
      await supprimerImage(avant.photo_cle as string);
  } else {
    const { data: dernier } = await supabase
      .from("bureau")
      .select("ordre")
      .eq("pole", pole)
      .order("ordre", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase.from("bureau").insert({
      nom,
      poste,
      promo,
      pole,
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
  const supabase = await createClient();
  const { data: membre } = await supabase
    .from("bureau")
    .select("pole")
    .eq("id", id)
    .maybeSingle();
  if (!membre) return;
  // On déplace seulement parmi les membres du même pôle
  await deplacer("bureau", id, formData.get("sens") === "haut", {
    colonne: "pole",
    valeur: membre.pole as string,
  });
}

/** Monte ou descend une ligne d'une liste ordonnée, puis renumérote 1, 2, 3… */
async function deplacer(
  table: "bureau" | "missions" | "album_photos",
  id: string,
  haut: boolean,
  filtre?: { colonne: string; valeur: string },
) {
  const sens = haut ? -1 : 1;
  const supabase = await createClient();
  let requete = supabase.from(table).select("id, ordre");
  if (filtre) requete = requete.eq(filtre.colonne, filtre.valeur);
  const { data } = await requete.order("ordre").order("created_at");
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
            .from(table)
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
  const categorie = String(formData.get("categorie") ?? "");
  const horaire = texte(formData, "horaire", 60) || null;
  const lien = texte(formData, "lien", 500) || null;
  const albumId = String(formData.get("album_id") ?? "") || null;
  const publie = formData.get("publie") === "on";
  const image = cleImage(formData, "image_cle");
  if (!titre) return { erreur: "Le titre est obligatoire." };
  if (!estCategorieActualite(categorie))
    return { erreur: "Choisis une catégorie." };
  if (lien && !/^https?:\/\/\S+$/.test(lien))
    return {
      erreur: "Le lien doit être une adresse complète (https://…).",
    };
  if (albumId && !UUID.test(albumId)) return { erreur: "Album invalide." };
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return { erreur: "Date invalide." };
  if (image === "invalide") return { erreur: "Image invalide." };

  const valeurs = {
    titre,
    resume,
    contenu,
    lieu,
    date_evenement: date || null,
    categorie,
    horaire,
    lien,
    album_id: albumId,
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

// ---------------------------------------------------------------- Missions

export async function enregistrerMission(
  _: EtatVitrine,
  formData: FormData,
): Promise<EtatVitrine> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const titre = texte(formData, "titre", 80);
  const texteMission = texte(formData, "texte", 400);
  const icone = String(formData.get("icone") ?? "");
  if (!titre) return { erreur: "Le titre est obligatoire." };
  if (!estIconeMission(icone)) return { erreur: "Choisis une icône." };

  const supabase = await createClient();
  if (id) {
    if (!UUID.test(id)) return { erreur: "Mission introuvable." };
    const { error } = await supabase
      .from("missions")
      .update({ titre, texte: texteMission, icone })
      .eq("id", id);
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
  } else {
    const { data: dernier } = await supabase
      .from("missions")
      .select("ordre")
      .order("ordre", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase.from("missions").insert({
      titre,
      texte: texteMission,
      icone,
      ordre: ((dernier?.ordre as number | undefined) ?? 0) + 1,
    });
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
  }
  rafraichirVitrine();
  return { succes: id ? "Mission modifiée." : "Mission ajoutée." };
}

export async function supprimerMission(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.from("missions").delete().eq("id", id);
  rafraichirVitrine();
}

export async function deplacerMission(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  await deplacer("missions", id, formData.get("sens") === "haut");
}

// ---------------------------------------------------------------- Albums photos

export async function enregistrerAlbum(
  _: EtatVitrine,
  formData: FormData,
): Promise<EtatVitrine> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  const titre = texte(formData, "titre", 150);
  const description = texte(formData, "description", 1000) || null;
  const date = String(formData.get("date_album") ?? "");
  const publie = formData.get("publie") === "on";
  if (!titre) return { erreur: "Le titre est obligatoire." };
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return { erreur: "Date invalide." };

  const valeurs = { titre, description, date_album: date || null, publie };
  const supabase = await createClient();
  if (id) {
    if (!UUID.test(id)) return { erreur: "Album introuvable." };
    const { error } = await supabase
      .from("albums")
      .update(valeurs)
      .eq("id", id);
    if (error) return { erreur: "Enregistrement impossible. Réessaie." };
    rafraichirVitrine();
    return {
      succes: publie
        ? "Album enregistré et publié."
        : "Album enregistré (invisible pour les visiteurs tant qu'il n'est pas publié).",
    };
  }
  const { data, error } = await supabase
    .from("albums")
    .insert(valeurs)
    .select("id")
    .single();
  if (error || !data) return { erreur: "Enregistrement impossible. Réessaie." };
  rafraichirVitrine();
  redirect(`/admin/vitrine/albums/${data.id}?cree=1`);
}

export async function supprimerAlbum(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  const { data: photos } = await supabase
    .from("album_photos")
    .select("image_cle")
    .eq("album_id", id);
  const { error } = await supabase.from("albums").delete().eq("id", id);
  if (!error)
    await Promise.all(
      (photos ?? []).map((p) => supprimerImage(p.image_cle as string)),
    );
  rafraichirVitrine();
  redirect("/admin/vitrine/albums");
}

/** Ajoute à l'album une photo déjà envoyée (par envoyerImageVitrine). */
export async function ajouterPhotoAlbum(
  albumId: string,
  cle: string,
): Promise<{ erreur?: string }> {
  await exigerAdmin();
  if (!UUID.test(albumId) || !CLE_IMAGE_VITRINE.test(cle))
    return { erreur: "Photo invalide." };
  const supabase = await createClient();
  const { data: dernier } = await supabase
    .from("album_photos")
    .select("ordre")
    .eq("album_id", albumId)
    .order("ordre", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("album_photos").insert({
    album_id: albumId,
    image_cle: cle,
    ordre: ((dernier?.ordre as number | undefined) ?? 0) + 1,
  });
  if (error) {
    await supprimerImage(cle);
    return { erreur: "Impossible d'ajouter la photo à l'album." };
  }
  rafraichirVitrine();
  return {};
}

export async function modifierLegendePhoto(
  formData: FormData,
): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const legende = texte(formData, "legende", 200) || null;
  const supabase = await createClient();
  await supabase.from("album_photos").update({ legende }).eq("id", id);
  rafraichirVitrine();
}

export async function supprimerPhotoAlbum(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("album_photos")
    .delete()
    .eq("id", id)
    .select("image_cle")
    .maybeSingle();
  await supprimerImage(data?.image_cle as string | null);
  rafraichirVitrine();
}

export async function deplacerPhotoAlbum(formData: FormData): Promise<void> {
  await exigerAdmin();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("album_photos")
    .select("album_id")
    .eq("id", id)
    .maybeSingle();
  if (!data) return;
  await deplacer("album_photos", id, formData.get("sens") === "haut", {
    colonne: "album_id",
    valeur: data.album_id as string,
  });
}

// ---------------------------------------------------------------- Coordonnées

export async function modifierCoordonnees(
  _: EtatVitrine,
  formData: FormData,
): Promise<EtatVitrine> {
  await exigerAdmin();
  const telephone = texte(formData, "telephone", 40) || null;
  const email = texte(formData, "email", 200) || null;
  const localisation = texte(formData, "localisation", 200) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { erreur: "Adresse e-mail invalide." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("coordonnees")
    .update({ telephone, email, localisation })
    .eq("id", true);
  if (error) return { erreur: "Enregistrement impossible. Réessaie." };
  rafraichirVitrine();
  return { succes: "Coordonnées enregistrées. Elles sont visibles sur /contact." };
}
