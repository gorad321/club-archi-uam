@AGENTS.md

# Club Architecture UAM — plateforme de stockage + vitrine

Cahier des charges complet : `docs/cahier-des-charges.md` (source de vérité).

## Stack
- Next.js 16 (App Router, `src/`) + TypeScript + Tailwind v4. En Next 16, `middleware` s'appelle `proxy` (`src/proxy.ts`).
- Supabase (Postgres, Auth, RLS) via `@supabase/ssr` : clients dans `src/lib/supabase/`.
- Backblaze B2 (bucket privé, API S3, URLs signées) — à partir de l'étape 2.
- Hébergement Vercel.

## Règles
- Interface 100 % en français. PC d'abord, responsive mobile.
- Style : minimaliste, agence d'architecture (blanc, noir, typo forte, angles droits, travaux mis en avant).
- Rôles : `admin`, `membre` (email @uam.edu.sn, attribué par trigger SQL), `externe` (autre email). Visiteur = non connecté.
- Toute règle d'accès est appliquée en RLS côté base (`is_admin()`, `is_membre_actif()`), jamais seulement dans l'interface. Les pages revérifient avec `exigerConnexion()` / `exigerAdmin()` (`src/lib/auth.ts`).
- Les fichiers ne passent jamais par le serveur Next.js : envoi direct navigateur → B2.
- Clé `SUPABASE_SERVICE_ROLE_KEY` uniquement côté serveur, jamais dans un composant client.
- Migrations SQL numérotées dans `supabase/migrations/`, exécutées dans le SQL Editor de Supabase.
- Avancer par petites étapes ; ne pas coder les étapes suivantes sans demande.

## Avancement
- [x] Étape 1 : comptes, rôles, inscription/connexion, /compte, /admin protégé
- [ ] Étape 2 : Backblaze B2 + envoi multipart avec reprise
- [ ] Étape 3 : création d'un travail + statut « En attente »
- [ ] Étape 4 : espace admin (validation, comptes, tags)
- [ ] Étape 5 : exploration, filtres, recherche, page travail, favoris
- [ ] Étape 6 : visionneuses
- [ ] Étape 7 : corbeille, versions, notifications, emails (Resend), journal
- [ ] Étape 8 : vitrine modifiable
- [ ] Étape 9 : tableau de bord stockage + alertes
- [ ] Étape 10 : tests et lancement
