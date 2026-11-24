"use server";

import { revalidatePath } from "next/cache";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { exigerAdmin } from "@/lib/auth";
import { b2, bucketB2, prefixeEnvois } from "@/lib/b2";

export async function supprimerFichierTest(formData: FormData) {
  const profil = await exigerAdmin();
  const cle = String(formData.get("cle") ?? "");
  if (!cle.startsWith(prefixeEnvois(profil.id)) || cle.includes("..")) return;

  await b2().send(new DeleteObjectCommand({ Bucket: bucketB2(), Key: cle }));
  revalidatePath("/admin/test-envoi");
}
