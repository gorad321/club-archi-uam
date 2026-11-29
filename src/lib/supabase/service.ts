import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client Supabase avec la clé de service : contourne les règles d'accès.
 * Réservé au serveur, pour des écritures contrôlées par le code (ex. formulaire de contact).
 */
export function clientService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !cle)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante dans .env.local");
  return createClient(url, cle, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
