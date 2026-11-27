-- =====================================================================
-- Club Architecture UAM — Suppression du badge « Enseignant »
-- (décision du 25/11/2026 : fonction jugée inutile)
-- =====================================================================

-- 1. La protection des champs sensibles ne mentionne plus le badge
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

  if (new.role <> old.role or new.statut <> old.statut)
     and auth.uid() is not null          -- null = service_role / SQL Editor
     and not public.is_admin() then
    raise exception 'Modification interdite : seul un admin peut changer le rôle ou le statut.';
  end if;

  -- un admin ne peut pas se retirer lui-même ses droits (évite de perdre le dernier admin par erreur)
  if old.id = auth.uid() and old.role = 'admin'
     and (new.role <> 'admin' or new.statut <> 'actif') then
    raise exception 'Un admin ne peut pas se rétrograder ni se bloquer lui-même.';
  end if;

  return new;
end;
$$;

-- 2. Suppression de la colonne
alter table public.profiles drop column if exists badge_enseignant;
