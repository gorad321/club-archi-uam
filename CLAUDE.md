@AGENTS.md

# Club Architecture UAM — plateforme de stockage + vitrine

Cahier des charges complet : `docs/cahier-des-charges.md` (source de vérité).

## Stack
- Next.js 16 (App Router, `src/`) + TypeScript + Tailwind v4. En Next 16, `middleware` s'appelle `proxy` (`src/proxy.ts`).
- Supabase (Postgres, Auth, RLS) via `@supabase/ssr` : clients dans `src/lib/supabase/`.
- Backblaze B2 : bucket privé `club-archi-uam-fichiers` (EU Central, `eu-central-003`), cycle de vie « dernière version seulement ». Client dans `src/lib/b2.ts` (checksums `WHEN_REQUIRED`, obligatoire pour B2). Signature des requêtes Uppy : `src/app/api/envois/signer/route.ts`. Fichiers envoyés dans `envois/{userId}/{uuid}/{nom}`. Règles CORS : `npm run b2:cors`. Test connexion : `npm run b2:test`.
- Règles fichiers (extensions, 500 Mo, types, logiciel deviné) : `src/lib/fichiers.ts`.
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
- [x] Étape 2 : Backblaze B2 + envoi direct (Uppy + URLs signées, multipart > 20 Mo, reprise) — page provisoire /admin/test-envoi
- [ ] Étape 3 : création d'un travail + statut « En attente »
- [ ] Étape 4 : espace admin (validation, comptes, tags)
- [ ] Étape 5 : exploration, filtres, recherche, page travail, favoris
- [ ] Étape 6 : visionneuses
- [ ] Étape 7 : corbeille, versions, notifications, emails (Resend), journal
- [ ] Étape 8 : vitrine modifiable
- [ ] Étape 9 : tableau de bord stockage + alertes
- [ ] Étape 10 : tests et lancement
