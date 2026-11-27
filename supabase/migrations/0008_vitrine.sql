-- =====================================================================
-- Club Architecture UAM — Étape 8 : vitrine modifiable par les admins
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0007)
--   pages_vitrine : textes des pages (Le club, Contact, Comment contribuer, Règlement)
--   bureau        : membres du bureau (photo facultative)
--   actualites    : événements et actualités (brouillon ou publié)
-- Lecture : tout le monde (actualités : seulement publiées, sauf admins).
-- Écriture : admins seulement. Chaque modification est notée dans le journal.
-- =====================================================================

create table public.pages_vitrine (
  slug     text primary key,
  titre    text not null check (char_length(titre) between 1 and 120),
  contenu  text not null default '' check (char_length(contenu) <= 50000),
  maj_le   timestamptz not null default now(),
  maj_par  uuid references public.profiles (id) on delete set null
);

create table public.bureau (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null check (char_length(nom) between 1 and 120),
  poste      text not null check (char_length(poste) between 1 and 120),
  promo      text check (char_length(promo) <= 60),
  photo_cle  text,
  ordre      int not null default 0,
  created_at timestamptz not null default now()
);

create table public.actualites (
  id             uuid primary key default gen_random_uuid(),
  titre          text not null check (char_length(titre) between 1 and 200),
  resume         text check (char_length(resume) <= 400),
  contenu        text not null default '' check (char_length(contenu) <= 50000),
  date_evenement date,
  lieu           text check (char_length(lieu) <= 200),
  image_cle      text,
  publie         boolean not null default false,
  publie_le      timestamptz,
  auteur_id      uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index actualites_publie_idx on public.actualites (publie, date_evenement desc nulls last, publie_le desc);

-- Dates tenues à jour par la base
create or replace function public.vitrine_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'pages_vitrine' then
    new.maj_le := now();
    new.maj_par := auth.uid();
  elsif tg_table_name = 'actualites' then
    new.updated_at := now();
    if tg_op = 'INSERT' then new.auteur_id := auth.uid(); end if;
    if new.publie and (tg_op = 'INSERT' or not old.publie) then new.publie_le := now(); end if;
    if not new.publie then new.publie_le := null; end if;
  end if;
  return new;
end;
$$;
create trigger pages_vitrine_dates before insert or update on public.pages_vitrine
  for each row execute function public.vitrine_dates();
create trigger actualites_dates before insert or update on public.actualites
  for each row execute function public.vitrine_dates();

-- Droits ---------------------------------------------------------------
alter table public.pages_vitrine enable row level security;
alter table public.bureau enable row level security;
alter table public.actualites enable row level security;

create policy "Pages lisibles par tous" on public.pages_vitrine for select to anon, authenticated using (true);
create policy "Pages modifiables par les admins" on public.pages_vitrine for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Bureau lisible par tous" on public.bureau for select to anon, authenticated using (true);
create policy "Bureau géré par les admins (ajout)" on public.bureau for insert to authenticated with check (public.is_admin());
create policy "Bureau géré par les admins (modif)" on public.bureau for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Bureau géré par les admins (suppr)" on public.bureau for delete to authenticated using (public.is_admin());

create policy "Actualités publiées lisibles par tous" on public.actualites for select to anon, authenticated
  using (publie or public.is_admin());
create policy "Actualités gérées par les admins (ajout)" on public.actualites for insert to authenticated with check (public.is_admin());
create policy "Actualités gérées par les admins (modif)" on public.actualites for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Actualités gérées par les admins (suppr)" on public.actualites for delete to authenticated using (public.is_admin());

grant select on public.pages_vitrine, public.bureau, public.actualites to anon, authenticated;
grant update (titre, contenu) on public.pages_vitrine to authenticated;
grant insert, update, delete on public.bureau, public.actualites to authenticated;

-- Journal --------------------------------------------------------------
-- Les colonnes « titre »/« nom » n'existent pas dans toutes les tables : on passe par to_jsonb
create or replace function public.journal_vitrine()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ligne jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  v_titre text := coalesce(v_ligne ->> 'titre', v_ligne ->> 'nom');
  v_avant boolean := case when tg_op = 'UPDATE' then (to_jsonb(old) ->> 'publie')::boolean end;
  v_apres boolean := (v_ligne ->> 'publie')::boolean;
begin
  if tg_table_name = 'pages_vitrine' then
    perform public.journaliser('page_modifiee', null, null, jsonb_build_object('page', v_titre));
  elsif tg_table_name = 'bureau' then
    perform public.journaliser(
      case tg_op when 'INSERT' then 'bureau_ajout' when 'DELETE' then 'bureau_retrait' else 'bureau_modifie' end,
      null, null, jsonb_build_object('nom', v_titre));
  elsif tg_op = 'INSERT' then
    perform public.journaliser(case when v_apres then 'actualite_publiee' else 'actualite_creee' end,
      null, null, jsonb_build_object('actualite', v_titre));
  elsif tg_op = 'DELETE' then
    perform public.journaliser('actualite_supprimee', null, null, jsonb_build_object('actualite', v_titre));
  elsif v_apres and not v_avant then
    perform public.journaliser('actualite_publiee', null, null, jsonb_build_object('actualite', v_titre));
  elsif v_avant and not v_apres then
    perform public.journaliser('actualite_depubliee', null, null, jsonb_build_object('actualite', v_titre));
  else
    perform public.journaliser('actualite_modifiee', null, null, jsonb_build_object('actualite', v_titre));
  end if;
  return null;
end;
$$;
create trigger journal_pages_vitrine after update on public.pages_vitrine
  for each row execute function public.journal_vitrine();
create trigger journal_bureau after insert or update or delete on public.bureau
  for each row execute function public.journal_vitrine();
create trigger journal_actualites after insert or update or delete on public.actualites
  for each row execute function public.journal_vitrine();

-- Textes de départ (à personnaliser dans Admin > Vitrine) ----------------
insert into public.pages_vitrine (slug, titre, contenu) values
('le-club', 'Le club', $md$
Le **Club Architecture** réunit les étudiantes et étudiants de la filière architecture de l'Université Amadou Mahtar Mbow autour d'une même envie : apprendre ensemble, partager nos travaux et faire vivre l'architecture sur le campus.

## Ce que nous faisons

- **Partager les travaux** : plans, maquettes, cartes et rendus sont réunis sur ce site pour que chaque promotion profite du travail des autres.
- **Organiser des événements** : visites de chantier, ateliers logiciels (AutoCAD, Revit, SketchUp, QGIS), expositions et conférences.
- **S'entraider** : relectures de rendus, conseils pour les jurys, partage de ressources.

## Rejoindre le club

Tout étudiant de la filière peut participer. Crée un compte avec ton adresse **@uam.edu.sn** : tu pourras consulter et télécharger les travaux, et proposer les tiens.
$md$),
('contact', 'Contact', $md$
Une question, une idée d'événement, un partenariat ? Écris-nous.

- **E-mail** : *à compléter*
- **Instagram** : *à compléter*
- **Lieu** : Université Amadou Mahtar Mbow, Diamniadio

Tu peux aussi passer voir un membre du bureau (voir la page *Le club*).
$md$),
('comment-contribuer', 'Comment contribuer', $md$
## Proposer un travail

1. Connecte-toi avec ton adresse **@uam.edu.sn**.
2. Clique sur **Proposer un travail**.
3. Ajoute tes fichiers (500 Mo maximum par fichier) et une **image de couverture**.
4. Un admin vérifie ton travail, puis il apparaît dans la galerie.

## Les formats acceptés

| Type | Formats |
|---|---|
| Plans 2D | DWG, DXF |
| Maquettes 3D | RVT, SKP, 3DM, IFC, GLB, OBJ |
| Cartes / SIG | shapefile en .zip, GeoJSON, KML |
| Rendus | JPG, PNG, WEBP, TIFF |
| Documents | PDF, PPTX |

Pour les formats **DWG, RVT, SKP et PPTX**, joins aussi un **export PDF ou image** : c'est lui que les visiteurs voient.

## Les bonnes pratiques

- Donne un titre clair (projet, année, atelier).
- Choisis des tags pour qu'on retrouve facilement ton travail.
- Pour un shapefile, mets **tous** ses fichiers (.shp, .shx, .dbf, .prj) dans un seul .zip.
$md$),
('reglement', 'Règlement', $md$
En utilisant ce site, chaque membre s'engage à :

1. **Ne publier que ses propres travaux**, ou ceux de son groupe avec l'accord de chacun (indique les co-auteurs).
2. **Respecter le travail des autres** : les fichiers téléchargés servent à apprendre, pas à être rendus comme son propre travail.
3. **Ne pas diffuser** les fichiers sources en dehors de l'université sans l'accord de leur auteur.
4. **Ne pas publier** de contenu sans rapport avec l'architecture, offensant ou contenant des informations personnelles.

Les admins peuvent refuser ou retirer un travail qui ne respecte pas ces règles, et bloquer un compte en cas d'abus.
$md$);

-- Vérification rapide
select slug, titre from public.pages_vitrine order by slug;
