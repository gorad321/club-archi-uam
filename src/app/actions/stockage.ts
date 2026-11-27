"use server";

import { revalidatePath } from "next/cache";
import { exigerAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { mesurerBucket, verifierPaliers } from "@/lib/stockage";
import { formaterGo } from "@/lib/stockage-regles";

export type EtatStockage = { erreur?: string; succes?: string } | undefined;

/** Mesure tout de suite l'espace occupé dans Backblaze (bouton de la page Stockage). */
export async function mesurerMaintenant(): Promise<EtatStockage> {
  await exigerAdmin();
  try {
    const releve = await mesurerBucket();
    const supabase = await createClient();
    const { error } = await supabase.from("stockage_releves").insert(releve);
    if (error)
      return { erreur: "Mesure faite, mais impossible de l'enregistrer." };
    await verifierPaliers(releve.octets).catch((e) =>
      console.error("[stockage] alertes", e),
    );
    revalidatePath("/admin", "layout");
    return {
      succes: `Mesure enregistrée : ${formaterGo(releve.octets)} dans ${releve.objets.toLocaleString("fr-FR")} fichiers.`,
    };
  } catch (e) {
    console.error("[stockage]", e);
    return { erreur: "Backblaze n'a pas répondu. Réessaie dans un instant." };
  }
}
