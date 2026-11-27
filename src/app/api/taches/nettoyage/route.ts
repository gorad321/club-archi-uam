import { NextResponse, type NextRequest } from "next/server";
import { nettoyer } from "@/lib/nettoyage";
import { releverEtAlerter } from "@/lib/stockage";

/**
 * Tâche nocturne, appelée par Vercel Cron (voir vercel.json) :
 * nettoyage, puis mesure du stockage Backblaze (et email aux admins si un palier est franchi).
 * Vercel envoie automatiquement l'en-tête « Authorization: Bearer <CRON_SECRET> ».
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ erreur: "Non autorisé" }, { status: 401 });
  }
  try {
    const bilan = await nettoyer();
    const releve = await releverEtAlerter().catch((e) => {
      console.error("[stockage]", e);
      return null;
    });
    return NextResponse.json({ ok: true, ...bilan, stockage: releve?.octets });
  } catch (e) {
    console.error("[nettoyage]", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
