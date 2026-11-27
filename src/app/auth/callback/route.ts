import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Lien reçu par email (confirmation d'inscription, réinitialisation du mot de passe).
 * Gère les deux formats Supabase : ?code=... (PKCE) et ?token_hash=...&type=...
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const brut = searchParams.get("suivant") ?? "/compte";
  const suivant =
    brut.startsWith("/") && !brut.startsWith("//") ? brut : "/compte";

  const supabase = await createClient();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    ok = !error;
  }

  if (ok) {
    const destination =
      type === "recovery" ? "/reinitialiser-mot-de-passe" : suivant;
    return NextResponse.redirect(`${origin}${destination}`);
  }

  return NextResponse.redirect(`${origin}/connexion?lien=invalide`);
}
