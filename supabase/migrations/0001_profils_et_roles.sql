-- =====================================================================
-- Club Architecture UAM — Étape 1 : comptes, profils et rôles
-- À exécuter une seule fois dans Supabase > SQL Editor > New query > Run
-- =====================================================================

-- 1. Types ------------------------------------------------------------
create type public.role_utilisateur as enum ('admin', 'membre', 'externe');
create type public.statut_compte    as enum ('actif', 'bloque');

-- 2. Table des profils -----------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text not null,
  nom_complet      text not null default '',
  annee_etude      text check (annee_etude in ('L1', 'L2', 'L3', 'M1', 'M2', 'Autre')),
  role             public.role_utilisateur not null default 'externe',
  statut           public.statut_compte    not null default 'actif',
  badge_enseignant boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.profiles is 'Un profil par compte. Le rôle est attribué automatiquement à l''inscription.';

-- 3. Fonctions utilitaires pour les règles d'accès -------------------
-- security definer : lit profiles sans repasser par les règles RLS (évite la récursion)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and statut = 'actif'
  );
$$;

create or replace function public.is_membre_actif()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'membre') and statut = 'actif'
  );
$$;

-- 4. Création automatique du profil à l'inscription -----------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_annee text := new.raw_user_meta_data ->> 'annee_etude';
begin
  if v_annee not in ('L1', 'L2', 'L3', 'M1', 'M2', 'Autre') then
    v_annee := null;
  end if;

  insert into public.profiles (id, email, nom_complet, annee_etude, role)
  values (
    new.id,
    lower(new.email),
    coalesce(trim(new.raw_user_meta_data ->> 'nom_complet'), ''),
    v_annee,
    case
      when lower(new.email) like '%@uam.edu.sn' then 'membre'::public.role_utilisateur
      else 'externe'::public.role_utilisateur
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Protection des champs sensibles ---------------------------------
-- Un utilisateur peut modifier son nom et son année, mais jamais
-- son rôle, son statut, son badge, son email ou son id.
-- Seul un admin (ou le service_role côté serveur) peut les changer.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();

  if new.id <> old.id or new.email <> old.email then
    raise exception 'Modification interdite : id ou email.';
  end if;

  if (new.role <> old.role
      or new.statut <> old.statut
      or new.badge_enseignant <> old.badge_enseignant)
     and auth.uid() is not null          -- null = service_role / SQL Editor
     and not public.is_admin() then
    raise exception 'Modification interdite : seul un admin peut changer le rôle, le statut ou le badge.';
  end if;

  -- un admin ne peut pas se retirer lui-même ses droits (évite de perdre le dernier admin par erreur)
  if old.id = auth.uid() and old.role = 'admin'
     and (new.role <> 'admin' or new.statut <> 'actif') then
    raise exception 'Un admin ne peut pas se rétrograder ni se bloquer lui-même.';
  end if;

  return new;
end;
$$;

create trigger profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- 6. Règles d'accès (RLS) --------------------------------------------
alter table public.profiles enable row level security;

create policy "Lire son profil, ou tous si admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "Modifier son profil, ou tous si admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Pas de policy insert/delete : les profils sont créés par le trigger
-- et supprimés avec le compte (cascade).

-- 7. Droits explicites (ne dépend pas du réglage automatique du projet)
revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;
grant execute on function public.is_admin(), public.is_membre_actif() to authenticated;

-- =====================================================================
-- APRÈS l'exécution : te passer admin (remplace l'email)
-- update public.profiles set role = 'admin' where email = 'ton.email@uam.edu.sn';
-- =====================================================================
