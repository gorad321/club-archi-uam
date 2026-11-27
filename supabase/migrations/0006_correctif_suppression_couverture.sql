-- =====================================================================
-- Club Architecture UAM — Correctif (trouvé pendant les tests du 25/11/2026)
-- Supprimer un DWG envoyait aussi à la corbeille son aperçu, même si cet
-- aperçu servait de couverture : la couverture devenait invisible.
-- =====================================================================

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
  -- ses aperçus partent avec lui : interdit si l'un d'eux est la couverture
  if exists (select 1 from public.fichiers where apercu_pour = v.id and id = v_couv and supprime_le is null) then
    raise exception 'Son aperçu sert de couverture : choisis d''abord une autre image de couverture.';
  end if;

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
