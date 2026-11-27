-- =====================================================================
-- Club Architecture UAM — Étape 7b : journal d'activité
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0006)
-- Le journal est rempli automatiquement par la base (triggers) :
-- impossible de faire une action sans qu'elle soit enregistrée.
-- =====================================================================

create table public.journal (
  id            bigint generated always as identity primary key,
  cree_le       timestamptz not null default now(),
  acteur_id     uuid references public.profiles (id) on delete set null,
  acteur_nom    text,
  action        text not null,
  travail_id    uuid,          -- pas de clé étrangère : la ligne reste après suppression définitive
  travail_titre text,
  details       jsonb not null default '{}'
);

create index journal_date_idx on public.journal (cree_le desc);
create index journal_travail_idx on public.journal (travail_id, cree_le desc);
create index journal_action_idx on public.journal (action, cree_le desc);

alter table public.journal enable row level security;
create policy "Journal lisible par les admins" on public.journal for select to authenticated
  using (public.is_admin());
grant select on public.journal to authenticated;
-- aucune écriture directe : seulement par les fonctions ci-dessous

-- Écriture d'une ligne (usage interne)
create or replace function public.journaliser(
  p_action text, p_travail uuid, p_titre text, p_details jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nom text;
begin
  if auth.uid() is not null then
    select coalesce(nullif(nom_complet, ''), email) into v_nom from public.profiles where id = auth.uid();
  end if;
  insert into public.journal (acteur_id, acteur_nom, action, travail_id, travail_titre, details)
  values (auth.uid(), coalesce(v_nom, 'Système'), p_action, p_travail, p_titre, coalesce(p_details, '{}'));
end;
$$;
revoke execute on function public.journaliser(text, uuid, text, jsonb) from public, anon, authenticated;

-- Travaux ---------------------------------------------------------------
create or replace function public.journal_travaux()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.journaliser('travail_propose', new.id, new.titre);
  elsif new.statut is distinct from old.statut then
    perform public.journaliser(
      case
        when new.statut = 'valide' then 'travail_valide'
        when new.statut = 'refuse' then 'travail_refuse'
        when new.statut = 'corbeille' then 'travail_corbeille'
        when old.statut = 'corbeille' then 'travail_restaure'
        else 'travail_remis_en_attente'
      end,
      new.id, new.titre,
      case when new.statut = 'refuse' then jsonb_build_object('motif', new.motif_refus) else '{}'::jsonb end
    );
  elsif old.created_at < now() and (new.titre is distinct from old.titre or new.description is distinct from old.description
     or new.logiciel is distinct from old.logiciel or new.annee_etude is distinct from old.annee_etude
     or new.coauteurs is distinct from old.coauteurs or new.couverture_id is distinct from old.couverture_id) then
    perform public.journaliser('travail_modifie', new.id, new.titre,
      case when new.titre is distinct from old.titre then jsonb_build_object('ancien_titre', old.titre) else '{}'::jsonb end);
  end if;
  return null;
end;
$$;

create trigger journal_travaux
  after insert or update on public.travaux
  for each row execute function public.journal_travaux();

-- Fichiers --------------------------------------------------------------
create or replace function public.journal_fichiers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_titre text;
  v_cree timestamptz;
begin
  select titre, created_at into v_titre, v_cree from public.travaux where id = new.travail_id;
  if tg_op = 'INSERT' then
    -- les fichiers envoyés avec le travail sont déjà couverts par « travail_propose »
    if v_cree < now() then
      perform public.journaliser('fichier_ajoute', new.travail_id, v_titre, jsonb_build_object('fichier', new.nom));
    end if;
  elsif new.supprime_le is not null and old.supprime_le is null then
    perform public.journaliser('fichier_supprime', new.travail_id, v_titre, jsonb_build_object('fichier', new.nom));
  elsif new.supprime_le is null and old.supprime_le is not null then
    perform public.journaliser('fichier_restaure', new.travail_id, v_titre, jsonb_build_object('fichier', new.nom));
  elsif new.cle_b2 <> old.cle_b2 then
    perform public.journaliser(
      case when new.version > old.version then 'fichier_remplace' else 'version_restauree' end,
      new.travail_id, v_titre,
      jsonb_build_object('fichier', new.nom, 'ancien', old.nom, 'version', new.version));
  end if;
  return null;
end;
$$;

create trigger journal_fichiers
  after insert or update on public.fichiers
  for each row execute function public.journal_fichiers();

-- Comptes ---------------------------------------------------------------
create or replace function public.journal_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.journal (acteur_id, acteur_nom, action, details)
    values (new.id, coalesce(nullif(new.nom_complet, ''), new.email), 'inscription',
            jsonb_build_object('email', new.email, 'role', new.role));
  elsif new.role is distinct from old.role then
    perform public.journaliser('role_change', null, null,
      jsonb_build_object('compte', new.email, 'ancien', old.role, 'nouveau', new.role));
  elsif new.statut is distinct from old.statut then
    perform public.journaliser(case when new.statut = 'bloque' then 'compte_bloque' else 'compte_debloque' end,
      null, null, jsonb_build_object('compte', new.email));
  end if;
  return null;
end;
$$;

create trigger journal_profiles
  after insert or update on public.profiles
  for each row execute function public.journal_profiles();

-- Ouvertures et téléchargements (appelé par le site après contrôle des droits)
create or replace function public.journaliser_acces(p_fichier uuid, p_mode text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  select f.nom, f.travail_id, t.titre into v
    from public.fichiers f join public.travaux t on t.id = f.travail_id
   where f.id = p_fichier;
  if not found or not public.travail_visible(v.travail_id) then return; end if;
  perform public.journaliser(
    case when p_mode = 'attachment' then 'telechargement' else 'ouverture' end,
    v.travail_id, v.titre, jsonb_build_object('fichier', v.nom));
end;
$$;
grant execute on function public.journaliser_acces(uuid, text) to authenticated;
revoke execute on function public.journaliser_acces(uuid, text) from anon, public;
