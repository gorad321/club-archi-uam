-- =====================================================================
-- Club Architecture UAM — Étape 9 : tableau de bord du stockage + alertes
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0008)
--   stockage_releves : mesure de l'espace réellement occupé dans Backblaze
--                      (chaque nuit, ou à la demande d'un admin)
--   stockage_alertes : paliers déjà signalés par email (pour ne prévenir qu'une fois)
--   stats_stockage() : répartition par type, travaux et auteurs les plus lourds
-- =====================================================================

create table public.stockage_releves (
  id       bigint generated always as identity primary key,
  cree_le  timestamptz not null default now(),
  octets   bigint not null check (octets >= 0),
  objets   int not null check (objets >= 0),
  details  jsonb not null default '{}'  -- octets par dossier : envois/, vitrine/…
);
create index stockage_releves_date_idx on public.stockage_releves (cree_le desc);

create table public.stockage_alertes (
  palier_go int primary key,
  envoye_le timestamptz not null default now(),
  octets    bigint not null
);

alter table public.stockage_releves enable row level security;
alter table public.stockage_alertes enable row level security;
create policy "Relevés lisibles par les admins" on public.stockage_releves for select to authenticated
  using (public.is_admin());
create policy "Relevés ajoutés par les admins" on public.stockage_releves for insert to authenticated
  with check (public.is_admin());
create policy "Alertes lisibles par les admins" on public.stockage_alertes for select to authenticated
  using (public.is_admin());
grant select, insert on public.stockage_releves to authenticated;
grant select on public.stockage_alertes to authenticated;
-- Les alertes sont écrites par le serveur (clé service), jamais depuis le navigateur.

-- Statistiques (admins seulement) ----------------------------------------
create or replace function public.stats_stockage()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'Réservé aux admins.' using errcode = 'P0001';
  end if;

  select jsonb_build_object(
    'actifs', (select coalesce(sum(f.taille), 0) from public.fichiers f
               join public.travaux t on t.id = f.travail_id
               where f.supprime_le is null and t.statut <> 'corbeille'),
    'corbeille', (select coalesce(sum(f.taille), 0) from public.fichiers f
                  join public.travaux t on t.id = f.travail_id
                  where f.supprime_le is not null or t.statut = 'corbeille'),
    'nb_fichiers', (select count(*) from public.fichiers where supprime_le is null),
    'nb_versions', (select count(*) from public.fichiers where cle_precedente is not null),
    'par_type', coalesce((
      select jsonb_agg(x order by x.octets desc) from (
        select f.type, count(*) as nb, sum(f.taille) as octets
        from public.fichiers f join public.travaux t on t.id = f.travail_id
        where f.supprime_le is null and t.statut <> 'corbeille'
        group by f.type) x), '[]'),
    'travaux', coalesce((
      select jsonb_agg(x order by x.octets desc) from (
        select t.id, t.titre, t.auteur_nom, t.statut, count(f.id) as nb, sum(f.taille) as octets
        from public.travaux t join public.fichiers f on f.travail_id = t.id and f.supprime_le is null
        where t.statut <> 'corbeille'
        group by t.id order by sum(f.taille) desc limit 10) x), '[]'),
    'auteurs', coalesce((
      select jsonb_agg(x order by x.octets desc) from (
        select t.auteur_id, max(t.auteur_nom) as nom, count(distinct t.id) as nb_travaux, sum(f.taille) as octets
        from public.travaux t join public.fichiers f on f.travail_id = t.id and f.supprime_le is null
        where t.statut <> 'corbeille'
        group by t.auteur_id order by sum(f.taille) desc limit 10) x), '[]')
  ) into v;
  return v;
end;
$$;
revoke execute on function public.stats_stockage() from public, anon;
grant execute on function public.stats_stockage() to authenticated;
