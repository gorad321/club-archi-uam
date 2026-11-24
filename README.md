# Club Architecture UAM

Plateforme de stockage et vitrine des travaux de la filière architecture (UAM).
Cahier des charges : `docs/cahier-des-charges.md`.

## Lancer le projet en local

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.local.example` en `.env.local` et remplir les clés Supabase
   (Supabase > Settings > API).
3. Dans Supabase > SQL Editor, exécuter `supabase/migrations/0001_profils_et_roles.sql`.
4. Démarrer :
   ```bash
   npm run dev
   ```
   puis ouvrir http://localhost:3000

## Réglages Supabase indispensables

- **Authentication > Sign In / Providers > Email** : « Confirm email » activé.
- **Authentication > URL Configuration** :
  - Site URL : `http://localhost:3000` (puis l'adresse Vercel en production)
  - Redirect URLs : `http://localhost:3000/auth/callback` (et `https://clubarchi-uam.vercel.app/auth/callback`)

## Se passer admin

Après t'être inscrit et avoir confirmé ton email, dans le SQL Editor :

```sql
update public.profiles set role = 'admin' where email = 'ton.email@uam.edu.sn';
```
