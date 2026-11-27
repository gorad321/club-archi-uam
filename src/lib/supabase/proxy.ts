import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Rafraîchit la session Supabase à chaque requête et applique les
 * redirections d'accès (connexion requise, admin, compte bloqué).
 * Les pages refont leurs propres vérifications : le proxy n'est
 * qu'une première barrière.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([k, v]) =>
            response.headers.set(k, v),
          );
        },
      },
    },
  );

  // Ne rien mettre entre createServerClient et getUser.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const redirectTo = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  const needsAuth = [
    "/compte",
    "/admin",
    "/mes-travaux",
    "/travaux/nouveau",
    "/favoris",
  ].some((p) => path.startsWith(p));

  if (!user) {
    if (needsAuth) {
      const url = request.nextUrl.clone();
      url.pathname = "/connexion";
      url.search = `?suivant=${encodeURIComponent(path)}`;
      return NextResponse.redirect(url);
    }
    return response;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, statut")
    .eq("id", user.id)
    .single();

  if (profile?.statut === "bloque") {
    await supabase.auth.signOut();
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = "?bloque=1";
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  }

  if (path.startsWith("/admin") && profile?.role !== "admin") {
    return redirectTo("/");
  }

  // Un utilisateur connecté n'a rien à faire sur les pages de connexion/inscription
  if (path === "/connexion" || path === "/inscription") {
    return redirectTo("/compte");
  }

  return response;
}
