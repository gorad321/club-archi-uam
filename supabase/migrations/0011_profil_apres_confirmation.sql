-- =====================================================================
-- Communauté d'Architecture UAM : le profil n'est créé qu'après la confirmation de l'email
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0010)
-- Avant : le profil (et la ligne « inscription » du journal) apparaissait dès
-- l'inscription, même si la personne n'avait jamais cliqué sur le lien reçu.
-- Maintenant : le compte n'apparaît dans le site (liste des comptes, journal)
-- qu'au moment où l'email est confirmé. Supabase empêche déjà la connexion
-- tant que l'email n'est pas confirmé.
-- =====================================================================

-- Création du profil (commune aux deux déclencheurs ci-dessous)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_annee text := new.raw_user_meta_data ->> 'annee_etude';
begin
  -- Email pas encore confirmé : on attend le clic sur le lien
  if new.email_confirmed_at is null then
    return new;
  end if;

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
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- À l'inscription : profil créé seulement si l'email est déjà confirmé
-- (cas d'un compte ajouté à la main dans Supabase avec « Auto confirm »)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Au clic sur le lien de confirmation : création du profil
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();

-- Ménage : profils créés avant cette correction pour des emails jamais confirmés
delete from public.profiles p
using auth.users u
where u.id = p.id and u.email_confirmed_at is null;

-- Comptes confirmés qui n'auraient pas de profil (par sécurité)
insert into public.profiles (id, email, nom_complet, annee_etude, role)
select
  u.id,
  lower(u.email),
  coalesce(trim(u.raw_user_meta_data ->> 'nom_complet'), ''),
  case when u.raw_user_meta_data ->> 'annee_etude' in ('L1', 'L2', 'L3', 'M1', 'M2', 'Autre')
       then u.raw_user_meta_data ->> 'annee_etude' end,
  case when lower(u.email) like '%@uam.edu.sn' then 'membre'::public.role_utilisateur
       else 'externe'::public.role_utilisateur end
from auth.users u
where u.email_confirmed_at is not null
  and not exists (select 1 from public.profiles p where p.id = u.id);

-- Vérification : chaque compte confirmé a un profil, aucun compte non confirmé n'en a
select
  count(*) filter (where u.email_confirmed_at is not null) as comptes_confirmes,
  count(*) filter (where u.email_confirmed_at is null) as en_attente_de_confirmation,
  count(p.id) as profils
from auth.users u
left join public.profiles p on p.id = u.id;
