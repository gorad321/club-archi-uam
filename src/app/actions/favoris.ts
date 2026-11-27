"use server";

import { revalidatePath } from "next/cache";
import { getProfilCourant } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ajoute ou retire un travail des favoris. Renvoie le nouvel état. */
export async function basculerFavori(
  travailId: string,
  ajouter: boolean,
): Promise<{ ok: boolean; favori: boolean }> {
  const profil = await getProfilCourant();
  if (!profil || !UUID.test(travailId)) return { ok: false, favori: !ajouter };

  const supabase = await createClient();
  const { error } = ajouter
    ? await supabase
        .from("favoris")
        .upsert(
          { profil_id: profil.id, travail_id: travailId },
          { ignoreDuplicates: true },
        )
    : await supabase
        .from("favoris")
        .delete()
        .eq("profil_id", profil.id)
        .eq("travail_id", travailId);

  if (error) return { ok: false, favori: !ajouter };
  revalidatePath("/favoris");
  return { ok: true, favori: ajouter };
}
