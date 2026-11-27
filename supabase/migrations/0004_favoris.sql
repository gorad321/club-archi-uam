-- =====================================================================
-- Club Architecture UAM — Étape 5 : favoris
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0003)
-- =====================================================================

create table public.favoris (
  profil_id  uuid not null references public.profiles (id) on delete cascade,
  travail_id uuid not null references public.travaux (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profil_id, travail_id)
);

create index favoris_profil_date_idx on public.favoris (profil_id, created_at desc);

-- Toute personne connectée et active (membre, admin ou compte externe)
create or replace function public.est_actif()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and statut = 'actif');
$$;

alter table public.favoris enable row level security;

create policy "Voir ses favoris" on public.favoris for select to authenticated
  using (profil_id = auth.uid());

create policy "Ajouter un favori (travail validé)" on public.favoris for insert to authenticated
  with check (
    profil_id = auth.uid()
    and public.est_actif()
    and exists (select 1 from public.travaux t where t.id = travail_id and t.statut = 'valide')
  );

create policy "Retirer un favori" on public.favoris for delete to authenticated
  using (profil_id = auth.uid());

grant select, insert, delete on public.favoris to authenticated;
grant execute on function public.est_actif() to authenticated;
