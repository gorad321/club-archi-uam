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
- Triggers travaux/fichiers en `security invoker` : `current_user = 'authenticated'` = appel direct du site (règles strictes) ; les fonctions `security definer` (remplacer_fichier, supprimer_fichier, corbeille_travail…) font les opérations sensibles.
- Tables : profiles, travaux (statut en_attente/valide/refuse/corbeille, auteur_nom recopié), fichiers (cle_b2, apercu_pour, version/cle_precedente pour l'étape 7), tags, travail_tags. Les droits de statut sont protégés par trigger (admin seulement).
- Migrations SQL numérotées dans `supabase/migrations/`, exécutées dans le SQL Editor de Supabase.
- Avancer par petites étapes ; ne pas coder les étapes suivantes sans demande.

## Avancement
- [x] Étape 1 : comptes, rôles, inscription/connexion, /compte, /admin protégé
- [x] Étape 2 : Backblaze B2 + envoi direct (Uppy + URLs signées, multipart > 20 Mo, reprise) — page provisoire /admin/test-envoi
- [x] Étape 3 : /travaux/nouveau (formulaire + envoi auto, aperçu obligatoire DWG/RVT/SKP/PPTX, couverture, vérif zip shapefile, brouillon localStorage) → RPC `creer_travail` ; /mes-travaux. Migration 0002.
- [x] Étape 4 : espace admin /admin (tableau de bord, /admin/validation valider/refuser avec motif/remettre en attente, /admin/comptes rôle/blocage, /admin/tags), badge du nombre en attente dans le menu, vérification du zip dès le dépôt. Actions : src/app/actions/admin.ts
- [x] Étape 5 : /galerie (filtres type/année/logiciel/tag, recherche titre+tags, pagination 24), /travaux/[id] (externes = aperçus PDF/images seulement, membres = téléchargement + ZIP navigateur via client-zip ≤ 1 Go), /favoris, accueil avec travaux récents, menu compte déroulant. Vignettes : /api/vignettes/[id] (sharp, WebP, floutées côté serveur pour les visiteurs). Migration 0004 (favoris).
- [x] Étape 6 : visionneuses — page /travaux/[id]/voir/[fichier] (précédent/suivant), composants src/components/visionneuses (chargés à la demande) : images OpenSeadragon, PDF lecteur du navigateur, 3D three.js (GLB+Draco/Meshopt, OBJ, 3DM via rhino3dm, IFC via web-ifc), DXF dxf-viewer (calques), DWG converti en DXF dans le navigateur par LibreDWG (@mlightcad/libredwg-web, GPL-3.0 → le code du site doit rester consultable publiquement ; wasm dans public/vendor/libredwg, voir visionneuses/dwg.ts ; l'aperçu PDF/image reste obligatoire), cartes MapLibre (shapefile zip via shpjs avec reprojection .prj, GeoJSON, KML ; fonds OSM/Esri). Règles : lib/visionneuse.ts (externes = aperçus seulement ; avertissement > 150 Mo). Lien temporaire : /api/fichiers/[id]?format=json (30 min). Fichiers servis tels quels dans public/vendor (wasm web-ifc, rhino3dm, draco, worker MapLibre, police DejaVu) : à recopier si on met à jour ces bibliothèques. package.json `overrides` : dxf-viewer utilise notre three.
- [x] Étape 7a : /travaux/[id]/modifier (infos, tags, couverture, ajouter/remplacer/supprimer fichiers, version précédente), corbeille 10 j (travaux + fichiers) via fonctions SQL contrôlées (migration 0005), nettoyage nocturne (lib/nettoyage.ts, /api/taches/nettoyage + vercel.json cron, bouton admin).
- [x] Étape 7b : journal (table `journal` remplie par triggers, migration 0007, /admin/journal, activité récente), ouvertures/téléchargements via /api/fichiers/[id] (droits + journal + redirection signée 5 min), emails aux admins via SMTP (lib/email.ts, inactif tant que SMTP_* vide ; 1 email/h max par travail modifié)
- [x] Étape 8 : vitrine modifiable — migration 0008 (pages_vitrine, bureau, actualites ; RLS lecture publique / écriture admin ; journal par triggers). Pages publiques /le-club (+ bureau), /actualites(+[id]), /contact, /contribuer, /reglement (texte Markdown via react-markdown, HTML ignoré). Admin /admin/vitrine (pages, bureau ordonné, actualités brouillon/publié). Images : réduites dans le navigateur puis converties en WebP par une server action (actions/vitrine.ts) → B2 vitrine/<uuid>.webp, servies par /api/vitrine/[nom] (seulement si utilisées par un élément visible) ; images abandonnées supprimées par le nettoyage (> 7 j).
- [x] Étape 9 : stockage — migration 0009 (stockage_releves, stockage_alertes, RPC stats_stockage admin). lib/stockage.ts mesure le bucket B2 (ListObjectsV2) chaque nuit dans /api/taches/nettoyage + bouton « Mesurer maintenant » (actions/stockage.ts). Alertes email aux admins par palier (lib/stockage-regles.ts : 8, 10, 25, 50… Go ; réarmées si l'espace redescend). Page /admin/stockage (total vs 10 Go gratuits, coût estimé, graphique 90 j, répartition par type, travaux/auteurs les plus lourds) + carte sur le tableau de bord. Tarif B2 vérifié nov. 2026 : 6,95 $/To/mois, 10 Go gratuits.
- [ ] Étape 10 : tests et lancement
