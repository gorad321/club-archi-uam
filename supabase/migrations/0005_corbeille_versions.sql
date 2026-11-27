-- =====================================================================
-- Club Architecture UAM — Étape 7a : modifier, versions, corbeille
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0004)
-- =====================================================================

-- 1. Nouvelles colonnes ----------------------------------------------
alter table public.travaux  add column if not exists statut_avant_corbeille public.statut_travail;
alter table public.fichiers add column if not exists supprime_le timestamptz;

-- 2. Qui peut gérer un travail : son auteur (membre actif) ou un admin --
create or replace function public.peut_gerer(p_travail uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (public.est_auteur(p_travail) and public.is_membre_actif()) or public.is_admin();
$$;

-- 3. Protection des travaux ------------------------------------------
-- « security invoker » : current_user vaut 'authenticated' quand l'appel vient du site,
-- et le propriétaire de la fonction quand il vient d'une fonction contrôlée ci-dessous.
create or replace function public.travaux_avant_modification()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.auteur_id := old.auteur_id;

  if current_user = 'authenticated' and not public.is_admin() then
    if new.statut <> old.statut
       or new.motif_refus is distinct from old.motif_refus
       or new.valide_le is distinct from old.valide_le
       or new.valide_par is distinct from old.valide_par
       or new.supprime_le is distinct from old.supprime_le
       or new.statut_avant_corbeille is distinct from old.statut_avant_corbeille then
      raise exception 'Seul un admin peut changer le statut d''un travail.';
    end if;
    new.auteur_nom := old.auteur_nom;
  end if;

  if new.couverture_id is distinct from old.couverture_id and new.couverture_id is not null then
    if not exists (
      select 1 from public.fichiers f
      where f.id = new.couverture_id and f.travail_id = new.id and f.supprime_le is null
        and f.extension in ('jpg', 'jpeg', 'png', 'webp')
    ) then
      raise exception 'La couverture doit être une image (JPG, PNG, WEBP) de ce travail.';
    end if;
  end if;

  return new;
end;
$$;

-- 4. Protection des fichiers -----------------------------------------
-- Depuis le site, l'auteur peut seulement changer le rattachement d'aperçu, l'ordre et le nom.
-- Remplacer, supprimer ou restaurer passe par les fonctions contrôlées plus bas.
create or replace function public.fichiers_avant_modification()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if new.cle_b2 <> old.cle_b2
       or new.cle_precedente is distinct from old.cle_precedente
       or new.taille <> old.taille
       or new.version <> old.version
       or new.travail_id <> old.travail_id
       or new.extension <> old.extension
       or new.type <> old.type
       or new.supprime_le is distinct from old.supprime_le then
      raise exception 'Modification de fichier non autorisée.';
    end if;
  end if;

  if new.apercu_pour is not null and new.apercu_pour is distinct from old.apercu_pour then
    if new.apercu_pour = new.id or not exists (
      select 1 from public.fichiers f where f.id = new.apercu_pour and f.travail_id = new.travail_id
    ) then
      raise exception 'Aperçu mal rattaché.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists fichiers_avant_modification on public.fichiers;
create trigger fichiers_avant_modification
  before update on public.fichiers
  for each row execute function public.fichiers_avant_modification();

-- Suppression définitive : admins seulement (les auteurs passent par la corbeille)
drop policy if exists "Supprimer ses fichiers ou admin" on public.fichiers;
create policy "Supprimer des fichiers (admin)" on public.fichiers for delete to authenticated
  using (public.is_admin());

-- Les fichiers dans la corbeille ne sont visibles que par l'auteur et les admins
drop policy if exists "Lire les fichiers" on public.fichiers;
create policy "Lire les fichiers" on public.fichiers for select to anon, authenticated
  using (
    public.travail_visible(travail_id)
    and (supprime_le is null or public.est_auteur(travail_id) or public.is_admin())
  );

-- 5. Fonctions contrôlées --------------------------------------------

-- Remplacer un fichier par une nouvelle version (même format).
-- Renvoie la clé de l'avant-dernière version, à supprimer de Backblaze.
create or replace function public.remplacer_fichier(
  p_fichier uuid, p_cle text, p_nom text, p_taille bigint, p_type_mime text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.fichiers%rowtype;
  v_ext text := lower(substring(p_cle from '\.([^./]+)$'));
begin
  select * into v from public.fichiers where id = p_fichier and supprime_le is null;
  if not found then raise exception 'Fichier introuvable.'; end if;
  if not public.peut_gerer(v.travail_id) then raise exception 'Accès refusé.'; end if;
  if p_cle not like 'envois/' || auth.uid()::text || '/%' then raise exception 'Fichier invalide.'; end if;
  if v_ext is distinct from v.extension then
    raise exception 'La nouvelle version doit être au même format (.%).', v.extension;
  end if;
  if p_taille <= 0 or p_taille > 524288000 then raise exception 'Taille invalide.'; end if;
  if exists (select 1 from public.fichiers where cle_b2 = p_cle or cle_precedente = p_cle) then
    raise exception 'Fichier déjà utilisé.';
  end if;

  update public.fichiers
     set cle_precedente = v.cle_b2, cle_b2 = p_cle, nom = left(p_nom, 200),
         taille = p_taille, type_mime = p_type_mime, version = v.version + 1
   where id = p_fichier;
  update public.travaux set updated_at = now() where id = v.travail_id;
  return v.cle_precedente;
end;
$$;

-- Revenir à la version précédente (et inversement : les deux versions s'échangent)
create or replace function public.restaurer_version_fichier(p_fichier uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.fichiers%rowtype;
begin
  select * into v from public.fichiers where id = p_fichier and supprime_le is null;
  if not found then raise exception 'Fichier introuvable.'; end if;
  if not public.peut_gerer(v.travail_id) then raise exception 'Accès refusé.'; end if;
  if v.cle_precedente is null then raise exception 'Pas de version précédente.'; end if;

  update public.fichiers
     set cle_b2 = v.cle_precedente, cle_precedente = v.cle_b2,
         nom = coalesce(nullif(substring(v.cle_precedente from '[^/]+$'), ''), v.nom),
         version = greatest(1, v.version - 1)
   where id = p_fichier;
  update public.travaux set updated_at = now() where id = v.travail_id;
end;
$$;

-- Mettre un fichier dans la corbeille (restaurable 10 jours)
create or replace function public.supprimer_fichier(p_fichier uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.fichiers%rowtype;
  v_couv uuid;
  v_source public.fichiers%rowtype;
begin
  select * into v from public.fichiers where id = p_fichier and supprime_le is null;
  if not found then raise exception 'Fichier introuvable.'; end if;
  if not public.peut_gerer(v.travail_id) then raise exception 'Accès refusé.'; end if;

  select couverture_id into v_couv from public.travaux where id = v.travail_id;
  if v_couv = v.id then raise exception 'C''est la couverture : choisis d''abord une autre image de couverture.'; end if;

  if (select count(*) from public.fichiers
       where travail_id = v.travail_id and supprime_le is null and apercu_pour is null and id <> v.id) = 0
     and v.apercu_pour is null then
    raise exception 'Un travail doit garder au moins un fichier.';
  end if;

  -- Dernier aperçu d'un format fermé : interdit
  if v.apercu_pour is not null then
    select * into v_source from public.fichiers where id = v.apercu_pour and supprime_le is null;
    if found and v_source.extension in ('dwg', 'rvt', 'skp', 'pptx') and (
      select count(*) from public.fichiers
       where apercu_pour = v_source.id and supprime_le is null and id <> v.id
    ) = 0 then
      raise exception '% a besoin d''un aperçu : ajoute-en un autre avant de supprimer celui-ci.', v_source.nom;
    end if;
  end if;

  update public.fichiers set supprime_le = now() where id = v.id or (apercu_pour = v.id and supprime_le is null);
  update public.travaux set updated_at = now() where id = v.travail_id;
end;
$$;

create or replace function public.restaurer_fichier(p_fichier uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.fichiers%rowtype;
begin
  select * into v from public.fichiers where id = p_fichier and supprime_le is not null;
  if not found then raise exception 'Fichier introuvable.'; end if;
  if not public.peut_gerer(v.travail_id) then raise exception 'Accès refusé.'; end if;
  -- restaure aussi les aperçus partis en même temps que lui
  update public.fichiers set supprime_le = null
   where id = v.id or (apercu_pour = v.id and supprime_le = v.supprime_le);
  update public.travaux set updated_at = now() where id = v.travail_id;
end;
$$;

-- Mettre un travail dans la corbeille / le restaurer
create or replace function public.corbeille_travail(p_travail uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.peut_gerer(p_travail) then raise exception 'Accès refusé.'; end if;
  update public.travaux
     set statut_avant_corbeille = statut, statut = 'corbeille', supprime_le = now()
   where id = p_travail and statut <> 'corbeille';
end;
$$;

create or replace function public.restaurer_travail(p_travail uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.peut_gerer(p_travail) then raise exception 'Accès refusé.'; end if;
  update public.travaux
     set statut = coalesce(statut_avant_corbeille, 'en_attente'), statut_avant_corbeille = null, supprime_le = null
   where id = p_travail and statut = 'corbeille';
end;
$$;

grant execute on function
  public.peut_gerer(uuid),
  public.remplacer_fichier(uuid, text, text, bigint, text),
  public.restaurer_version_fichier(uuid),
  public.supprimer_fichier(uuid),
  public.restaurer_fichier(uuid),
  public.corbeille_travail(uuid),
  public.restaurer_travail(uuid)
to authenticated;

-- Ces fonctions ne doivent pas être appelables sans être connecté
revoke execute on function
  public.remplacer_fichier(uuid, text, text, bigint, text),
  public.restaurer_version_fichier(uuid),
  public.supprimer_fichier(uuid),
  public.restaurer_fichier(uuid),
  public.corbeille_travail(uuid),
  public.restaurer_travail(uuid)
from anon, public;
