-- =====================================================================
-- Club Architecture UAM — Étape 3 : travaux, fichiers, tags
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0001)
-- =====================================================================

-- 1. Types ------------------------------------------------------------
create type public.statut_travail as enum ('en_attente', 'valide', 'refuse', 'corbeille');

-- 2. Tags (liste gérée par les admins) -------------------------------
create table public.tags (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null unique check (length(trim(nom)) between 2 and 40),
  created_at timestamptz not null default now()
);

insert into public.tags (nom) values
  ('Logement'), ('Équipement public'), ('Urbanisme'), ('Paysage'), ('Patrimoine'),
  ('Réhabilitation'), ('Habitat durable'), ('Aménagement urbain'), ('Design intérieur'), ('Concours');

-- 3. Travaux ----------------------------------------------------------
create table public.travaux (
  id            uuid primary key default gen_random_uuid(),
  titre         text not null check (length(trim(titre)) between 3 and 150),
  description   text check (description is null or length(description) <= 5000),
  logiciel      text not null check (length(trim(logiciel)) between 2 and 120),
  annee_etude   text not null check (annee_etude in ('L1', 'L2', 'L3', 'M1', 'M2', 'Autre')),
  coauteurs     text[] not null default '{}' check (cardinality(coauteurs) <= 10),
  auteur_id     uuid not null references public.profiles (id) on delete cascade,
  auteur_nom    text not null default '',          -- copie du nom (lisible par tous sans exposer les profils)
  statut        public.statut_travail not null default 'en_attente',
  motif_refus   text,
  couverture_id uuid,                              -- fichier image de couverture (contrainte ajoutée plus bas)
  valide_le     timestamptz,
  valide_par    uuid references public.profiles (id) on delete set null,
  supprime_le   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index travaux_statut_date_idx on public.travaux (statut, created_at desc);
create index travaux_auteur_idx on public.travaux (auteur_id);

-- 4. Fichiers d'un travail -------------------------------------------
create table public.fichiers (
  id             uuid primary key default gen_random_uuid(),
  travail_id     uuid not null references public.travaux (id) on delete cascade,
  cle_b2         text not null unique,             -- chemin dans le bucket Backblaze
  nom            text not null,
  extension      text not null,
  type           text not null check (type in ('plan2d', 'maquette3d', 'carte', 'image', 'presentation', 'document')),
  taille         bigint not null check (taille > 0 and taille <= 524288000),  -- 500 Mo
  type_mime      text,
  apercu_pour    uuid references public.fichiers (id) on delete cascade,     -- export PDF/image d'un DWG, RVT, SKP, PPTX
  ordre          int not null default 0,
  version        int not null default 1,           -- étape 7 : versions
  cle_precedente text,                             -- étape 7 : version précédente
  created_at     timestamptz not null default now()
);

create index fichiers_travail_idx on public.fichiers (travail_id, ordre);

alter table public.travaux
  add constraint travaux_couverture_fk
  foreign key (couverture_id) references public.fichiers (id) on delete set null
  deferrable initially deferred;

-- 5. Tags d'un travail -----------------------------------------------
create table public.travail_tags (
  travail_id uuid not null references public.travaux (id) on delete cascade,
  tag_id     uuid not null references public.tags (id) on delete cascade,
  primary key (travail_id, tag_id)
);

-- 6. Fonction : un travail est-il visible par la personne connectée ? -
create or replace function public.travail_visible(p_travail_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.travaux t
    where t.id = p_travail_id
      and (t.statut = 'valide' or t.auteur_id = auth.uid() or public.is_admin())
  );
$$;

create or replace function public.est_auteur(p_travail_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.travaux t where t.id = p_travail_id and t.auteur_id = auth.uid());
$$;

-- 7. Triggers ---------------------------------------------------------
-- À la création : auteur = personne connectée, nom recopié, statut « en attente »
create or replace function public.travaux_avant_insertion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.auteur_id := auth.uid();
  end if;
  select coalesce(nullif(nom_complet, ''), email) into new.auteur_nom
    from public.profiles where id = new.auteur_id;
  if not public.is_admin() then
    new.statut := 'en_attente';
    new.motif_refus := null;
    new.valide_le := null;
    new.valide_par := null;
  end if;
  return new;
end;
$$;

create trigger travaux_avant_insertion
  before insert on public.travaux
  for each row execute function public.travaux_avant_insertion();

-- À la modification : seuls les admins changent le statut et la validation
create or replace function public.travaux_avant_modification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.auteur_id := old.auteur_id;
  if auth.uid() is not null and not public.is_admin() then
    if new.statut <> old.statut
       or new.motif_refus is distinct from old.motif_refus
       or new.valide_le is distinct from old.valide_le
       or new.valide_par is distinct from old.valide_par then
      raise exception 'Seul un admin peut changer le statut d''un travail.';
    end if;
    new.auteur_nom := old.auteur_nom;
  end if;
  return new;
end;
$$;

create trigger travaux_avant_modification
  before update on public.travaux
  for each row execute function public.travaux_avant_modification();

-- Si quelqu'un change son nom, il est mis à jour sur ses travaux
create or replace function public.profiles_sync_nom_travaux()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.nom_complet is distinct from old.nom_complet then
    update public.travaux set auteur_nom = coalesce(nullif(new.nom_complet, ''), new.email)
      where auteur_id = new.id;
  end if;
  return new;
end;
$$;

create trigger profiles_sync_nom_travaux
  after update on public.profiles
  for each row execute function public.profiles_sync_nom_travaux();

-- 8. Règles d'accès (RLS) --------------------------------------------
alter table public.tags enable row level security;
alter table public.travaux enable row level security;
alter table public.fichiers enable row level security;
alter table public.travail_tags enable row level security;

-- Tags : lisibles par tous, gérés par les admins
create policy "Tags lisibles par tous" on public.tags for select to anon, authenticated using (true);
create policy "Tags gérés par les admins" on public.tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Travaux : validés visibles par tous ; les siens et tout pour un admin
create policy "Lire les travaux" on public.travaux for select to anon, authenticated
  using (statut = 'valide' or auteur_id = auth.uid() or public.is_admin());
create policy "Proposer un travail (membres)" on public.travaux for insert to authenticated
  with check (public.is_membre_actif() and auteur_id = auth.uid());
create policy "Modifier son travail ou admin" on public.travaux for update to authenticated
  using ((auteur_id = auth.uid() and public.is_membre_actif()) or public.is_admin())
  with check ((auteur_id = auth.uid() and public.is_membre_actif()) or public.is_admin());
create policy "Supprimer (admin)" on public.travaux for delete to authenticated
  using (public.is_admin());

-- Fichiers : mêmes règles de lecture que le travail ; ajout par l'auteur,
-- uniquement des fichiers de son propre dossier d'envoi
create policy "Lire les fichiers" on public.fichiers for select to anon, authenticated
  using (public.travail_visible(travail_id));
create policy "Ajouter des fichiers à son travail" on public.fichiers for insert to authenticated
  with check (
    public.is_membre_actif()
    and public.est_auteur(travail_id)
    and cle_b2 like 'envois/' || auth.uid()::text || '/%'
  );
create policy "Modifier ses fichiers ou admin" on public.fichiers for update to authenticated
  using ((public.est_auteur(travail_id) and public.is_membre_actif()) or public.is_admin())
  with check ((public.est_auteur(travail_id) and public.is_membre_actif()) or public.is_admin());
create policy "Supprimer ses fichiers ou admin" on public.fichiers for delete to authenticated
  using ((public.est_auteur(travail_id) and public.is_membre_actif()) or public.is_admin());

-- Tags d'un travail
create policy "Lire les tags des travaux" on public.travail_tags for select to anon, authenticated
  using (public.travail_visible(travail_id));
create policy "Gérer les tags de son travail" on public.travail_tags for all to authenticated
  using ((public.est_auteur(travail_id) and public.is_membre_actif()) or public.is_admin())
  with check ((public.est_auteur(travail_id) and public.is_membre_actif()) or public.is_admin());

-- 9. Droits explicites -----------------------------------------------
grant select on public.tags, public.travaux, public.fichiers, public.travail_tags to anon, authenticated;
grant insert, update, delete on public.tags, public.travaux, public.fichiers, public.travail_tags to authenticated;
grant execute on function public.travail_visible(uuid), public.est_auteur(uuid) to anon, authenticated;
-- Les règles lisibles par les visiteurs appellent is_admin() : elle doit être exécutable par « anon »
grant execute on function public.is_admin(), public.is_membre_actif() to anon;

-- 10. Création d'un travail en une seule opération (tout ou rien) ------
-- security invoker : les règles d'accès ci-dessus s'appliquent normalement.
-- Les vérifications sur les fichiers (taille réelle, aperçus, zip) sont faites
-- avant par le serveur du site, qui interroge Backblaze.
create or replace function public.creer_travail(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.travaux (titre, description, logiciel, annee_etude, coauteurs, auteur_id)
  values (
    trim(p ->> 'titre'),
    nullif(trim(coalesce(p ->> 'description', '')), ''),
    trim(p ->> 'logiciel'),
    p ->> 'annee_etude',
    coalesce(array(select jsonb_array_elements_text(p -> 'coauteurs')), '{}'),
    auth.uid()
  )
  returning id into v_id;

  insert into public.fichiers (id, travail_id, cle_b2, nom, extension, type, taille, type_mime, apercu_pour, ordre)
  select f.id, v_id, f.cle_b2, f.nom, f.extension, f.type, f.taille, f.type_mime, f.apercu_pour, f.ordre
  from jsonb_to_recordset(p -> 'fichiers') as f(
    id uuid, cle_b2 text, nom text, extension text, type text, taille bigint,
    type_mime text, apercu_pour uuid, ordre int
  );

  update public.travaux set couverture_id = (p ->> 'couverture_id')::uuid where id = v_id;

  insert into public.travail_tags (travail_id, tag_id)
  select v_id, t::uuid from jsonb_array_elements_text(coalesce(p -> 'tags', '[]')) as t;

  return v_id;
end;
$$;

grant execute on function public.creer_travail(jsonb) to authenticated;
