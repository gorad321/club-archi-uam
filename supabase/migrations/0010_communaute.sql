-- =====================================================================
-- Communauté d'Architecture UAM : refonte de la vitrine et des archives
-- À exécuter une seule fois dans Supabase > SQL Editor (après 0009)
--   1. Archives : catégorie (Projet, Cours, Exposé, Document, Référence),
--      matière, année universitaire ; un cours ne peut être publié que par un admin
--   2. Le club : bureau rangé par pôle, missions et engagements
--   3. Actualités : catégorie, horaire, lien, album photos lié
--   4. Albums photos de la vie de la communauté (admins seulement)
--   5. Contact : coordonnées modifiables et messages du formulaire
--   6. Nouveaux textes de départ (seulement pour les pages jamais modifiées)
-- =====================================================================

-- 1. Archives ----------------------------------------------------------
alter table public.travaux
  add column categorie text not null default 'projet'
    check (categorie in ('projet', 'cours', 'expose', 'document', 'reference')),
  add column matiere text check (matiere is null or char_length(matiere) <= 120),
  add column annee_universitaire text
    check (annee_universitaire is null or annee_universitaire ~ '^[0-9]{4}-[0-9]{4}$');

-- Le logiciel devient facultatif (un cours ou une référence n'en a pas toujours)
alter table public.travaux drop constraint if exists travaux_logiciel_check;
alter table public.travaux add constraint travaux_logiciel_check check (char_length(logiciel) <= 120);

create index travaux_categorie_idx on public.travaux (categorie, statut, valide_le desc);

-- Seuls les admins publient des cours (vérifié par la base, pas seulement par le site)
create or replace function public.travaux_categorie_cours()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.categorie = 'cours'
     and current_user = 'authenticated'
     and not public.is_admin()
     and (tg_op = 'INSERT' or old.categorie is distinct from 'cours') then
    raise exception 'Seuls les admins peuvent publier un cours.';
  end if;
  return new;
end;
$$;
create trigger travaux_categorie_cours
  before insert or update of categorie on public.travaux
  for each row execute function public.travaux_categorie_cours();

-- Création d'un travail : mêmes règles qu'avant, avec les nouveaux champs
create or replace function public.creer_travail(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.travaux (
    titre, description, logiciel, annee_etude, coauteurs, auteur_id,
    categorie, matiere, annee_universitaire
  )
  values (
    trim(p ->> 'titre'),
    nullif(trim(coalesce(p ->> 'description', '')), ''),
    trim(coalesce(p ->> 'logiciel', '')),
    p ->> 'annee_etude',
    coalesce(array(select jsonb_array_elements_text(p -> 'coauteurs')), '{}'),
    auth.uid(),
    coalesce(p ->> 'categorie', 'projet'),
    nullif(trim(coalesce(p ->> 'matiere', '')), ''),
    nullif(p ->> 'annee_universitaire', '')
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

-- Journal : les nouveaux champs comptent comme une modification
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
     or new.coauteurs is distinct from old.coauteurs or new.couverture_id is distinct from old.couverture_id
     or new.categorie is distinct from old.categorie or new.matiere is distinct from old.matiere
     or new.annee_universitaire is distinct from old.annee_universitaire) then
    perform public.journaliser('travail_modifie', new.id, new.titre,
      case when new.titre is distinct from old.titre then jsonb_build_object('ancien_titre', old.titre) else '{}'::jsonb end);
  end if;
  return null;
end;
$$;

-- 2. Le club -----------------------------------------------------------
alter table public.bureau
  add column pole text not null default 'direction'
    check (pole in ('direction', 'image', 'projets', 'accompagnement'));

create table public.missions (
  id         uuid primary key default gen_random_uuid(),
  titre      text not null check (char_length(titre) between 1 and 80),
  texte      text not null default '' check (char_length(texte) <= 400),
  icone      text not null default 'personnes'
    check (icone in ('personnes', 'ampoule', 'diplome', 'globe', 'compas', 'livre', 'coeur', 'etoile')),
  ordre      int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.missions enable row level security;
create policy "Missions lisibles par tous" on public.missions for select to anon, authenticated using (true);
create policy "Missions gérées par les admins (ajout)" on public.missions for insert to authenticated with check (public.is_admin());
create policy "Missions gérées par les admins (modif)" on public.missions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Missions gérées par les admins (suppr)" on public.missions for delete to authenticated using (public.is_admin());
grant select on public.missions to anon, authenticated;
grant insert, update, delete on public.missions to authenticated;

-- 3. Actualités --------------------------------------------------------
-- 4. Albums photos (créés avant, car une actualité peut renvoyer vers son album)
create table public.albums (
  id          uuid primary key default gen_random_uuid(),
  titre       text not null check (char_length(titre) between 1 and 150),
  description text check (description is null or char_length(description) <= 1000),
  date_album  date,
  publie      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index albums_publie_idx on public.albums (publie, date_album desc nulls last, created_at desc);

create table public.album_photos (
  id         uuid primary key default gen_random_uuid(),
  album_id   uuid not null references public.albums (id) on delete cascade,
  image_cle  text not null unique
    check (image_cle ~ '^vitrine/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'),
  legende    text check (legende is null or char_length(legende) <= 200),
  ordre      int not null default 0,
  created_at timestamptz not null default now()
);
create index album_photos_album_idx on public.album_photos (album_id, ordre, created_at);

alter table public.albums enable row level security;
alter table public.album_photos enable row level security;

create policy "Albums publiés lisibles par tous" on public.albums for select to anon, authenticated
  using (publie or public.is_admin());
create policy "Albums gérés par les admins (ajout)" on public.albums for insert to authenticated with check (public.is_admin());
create policy "Albums gérés par les admins (modif)" on public.albums for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Albums gérés par les admins (suppr)" on public.albums for delete to authenticated using (public.is_admin());

create policy "Photos des albums publiés lisibles par tous" on public.album_photos for select to anon, authenticated
  using (public.is_admin() or exists (select 1 from public.albums a where a.id = album_id and a.publie));
create policy "Photos gérées par les admins (ajout)" on public.album_photos for insert to authenticated with check (public.is_admin());
create policy "Photos gérées par les admins (modif)" on public.album_photos for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Photos gérées par les admins (suppr)" on public.album_photos for delete to authenticated using (public.is_admin());

grant select on public.albums, public.album_photos to anon, authenticated;
grant insert, update, delete on public.albums, public.album_photos to authenticated;

alter table public.actualites
  add column categorie text not null default 'activites'
    check (categorie in ('activites', 'conferences', 'formations', 'expositions', 'annonces', 'opportunites')),
  add column horaire text check (horaire is null or char_length(horaire) <= 60),
  add column lien text check (lien is null or (char_length(lien) <= 500 and lien ~ '^https?://')),
  add column album_id uuid references public.albums (id) on delete set null;

create index actualites_categorie_idx on public.actualites (categorie, publie);

-- 5. Contact -----------------------------------------------------------
create table public.coordonnees (
  id          boolean primary key default true check (id),   -- une seule ligne
  telephone   text check (telephone is null or char_length(telephone) <= 40),
  email       text check (email is null or char_length(email) <= 200),
  localisation text check (localisation is null or char_length(localisation) <= 200),
  maj_le      timestamptz not null default now()
);
insert into public.coordonnees (localisation)
values ('Université Amadou-Mahtar-Mbow (UAM), Diamniadio');

alter table public.coordonnees enable row level security;
create policy "Coordonnées lisibles par tous" on public.coordonnees for select to anon, authenticated using (true);
create policy "Coordonnées modifiables par les admins" on public.coordonnees for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.coordonnees to anon, authenticated;
grant update (telephone, email, localisation, maj_le) on public.coordonnees to authenticated;

-- Messages envoyés par le formulaire de contact.
-- Aucun droit d'écriture direct : le site les enregistre côté serveur (avec limite anti-spam).
create table public.messages_contact (
  id         uuid primary key default gen_random_uuid(),
  cree_le    timestamptz not null default now(),
  nom        text not null check (char_length(nom) between 1 and 120),
  email      text not null check (char_length(email) between 3 and 200),
  objet      text not null check (char_length(objet) between 1 and 200),
  message    text not null check (char_length(message) between 1 and 5000),
  empreinte  text,          -- adresse IP brouillée, pour limiter le nombre d'envois
  traite     boolean not null default false,
  traite_le  timestamptz,
  traite_par uuid references public.profiles (id) on delete set null
);
create index messages_contact_date_idx on public.messages_contact (traite, cree_le desc);
create index messages_contact_empreinte_idx on public.messages_contact (empreinte, cree_le desc);

alter table public.messages_contact enable row level security;
create policy "Messages lisibles par les admins" on public.messages_contact for select to authenticated
  using (public.is_admin());
create policy "Messages traités par les admins" on public.messages_contact for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Messages supprimés par les admins" on public.messages_contact for delete to authenticated
  using (public.is_admin());
grant select, delete on public.messages_contact to authenticated;
grant update (traite, traite_le, traite_par) on public.messages_contact to authenticated;

-- Dates tenues à jour par la base
create or replace function public.communaute_dates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'albums' then
    new.updated_at := now();
  elsif tg_table_name = 'coordonnees' then
    new.maj_le := now();
  elsif tg_table_name = 'messages_contact' then
    if new.traite and not old.traite then
      new.traite_le := now();
      new.traite_par := auth.uid();
    elsif not new.traite then
      new.traite_le := null;
      new.traite_par := null;
    end if;
  end if;
  return new;
end;
$$;
create trigger albums_dates before update on public.albums
  for each row execute function public.communaute_dates();
create trigger coordonnees_dates before update on public.coordonnees
  for each row execute function public.communaute_dates();
create trigger messages_contact_dates before update on public.messages_contact
  for each row execute function public.communaute_dates();

-- Journal --------------------------------------------------------------
create or replace function public.journal_communaute()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ligne jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if tg_table_name = 'missions' then
    perform public.journaliser('missions_modifiees', null, null,
      jsonb_build_object('nom', v_ligne ->> 'titre'));
  elsif tg_table_name = 'albums' then
    perform public.journaliser(
      case
        when tg_op = 'INSERT' then 'album_cree'
        when tg_op = 'DELETE' then 'album_supprime'
        when (v_ligne ->> 'publie')::boolean and not (to_jsonb(old) ->> 'publie')::boolean then 'album_publie'
        else 'album_modifie'
      end,
      null, null, jsonb_build_object('album', v_ligne ->> 'titre'));
  elsif tg_table_name = 'coordonnees' then
    perform public.journaliser('coordonnees_modifiees', null, null, '{}'::jsonb);
  elsif tg_table_name = 'messages_contact' and tg_op = 'INSERT' then
    perform public.journaliser('message_recu', null, null,
      jsonb_build_object('nom', v_ligne ->> 'nom', 'objet', v_ligne ->> 'objet'));
  end if;
  return null;
end;
$$;
create trigger journal_missions after insert or update or delete on public.missions
  for each row execute function public.journal_communaute();
create trigger journal_albums after insert or update or delete on public.albums
  for each row execute function public.journal_communaute();
create trigger journal_coordonnees after update on public.coordonnees
  for each row execute function public.journal_communaute();
create trigger journal_messages_contact after insert on public.messages_contact
  for each row execute function public.journal_communaute();

-- 6. Contenus de départ ------------------------------------------------
-- Nouvelles pages modifiables
insert into public.pages_vitrine (slug, titre, contenu) values
('accueil', 'Bienvenue dans les archives de la Communauté d''Architecture de l''UAM !', $md$
Bien plus qu'une bibliothèque numérique, cet espace est la vitrine de notre créativité et de notre parcours académique, de la L1 au Master.

Découvrez les projets réalisés par les étudiants, consultez des cours, des exposés, des documents et des références, et accédez à une collection de ressources utiles à votre formation.

Un espace pour partager nos travaux, transmettre nos connaissances et valoriser l'architecture étudiante.

**La mémoire de nos idées, la vitrine de nos projets.**
$md$),
('histoire', 'À l''origine d''une communauté', $md$
Tout commence avec une volonté commune : rapprocher les étudiants en architecture et créer un espace qui leur ressemble.

La communauté Archi' voit le jour avec une idée simple : permettre aux étudiants de s'entraider, de valoriser leurs réalisations et de construire ensemble un réseau solide.

Cette initiative marque le point de départ du Club d'Architecture de l'UAM.

Le **14 octobre 2026** marque officiellement sa création et l'engagement dans la structuration de son premier bureau, chargé de donner vie à cette ambition collective.

Depuis sa création, le club porte une vision : faire de chaque étudiant un acteur de la dynamique architecturale et universitaire.
$md$)
on conflict (slug) do nothing;

-- Pages existantes : remplacées seulement si leur texte de départ n'a pas été changé
update public.pages_vitrine set titre = 'Bienvenue dans la communauté Archi'' !', contenu = $md$
Le Club d'Architecture de l'Université Amadou-Mahtar-Mbow est une initiative étudiante née de la volonté de créer un espace de rencontre, d'entraide et de partage au sein du département d'architecture.

Créé par et pour les étudiants, le club rassemble une communauté autour d'une passion commune : l'architecture et les disciplines qui façonnent notre environnement.

Notre ambition est de favoriser les échanges entre promotions, de valoriser les productions étudiantes, de développer les compétences et de construire un réseau solide, aussi bien au sein de l'université qu'à l'extérieur.

À travers nos activités, formations, expositions, projets et initiatives solidaires, nous souhaitons faire du club un véritable moteur de vie étudiante et de rayonnement de notre département.
$md$
where slug = 'le-club' and (maj_par is null or contenu like '%Le **Club Architecture** réunit%');

update public.pages_vitrine set titre = 'Restons en contact !', contenu = $md$
Pour toute demande d'information, collaboration, suggestion ou renseignement concernant les archives, vous pouvez nous joindre par les moyens suivants.
$md$
where slug = 'contact' and (maj_par is null or contenu like '%à compléter%');

update public.pages_vitrine
set contenu = replace(replace(contenu, 'il apparaît dans la galerie', 'il apparaît dans les archives'),
                      'Club Architecture', 'Communauté d''Architecture')
where slug in ('comment-contribuer', 'reglement') and maj_par is null;

-- Missions et engagements
insert into public.missions (titre, texte, icone, ordre) values
('Entraide & partage', 'Encourager la solidarité entre promotions et le partage de connaissances.', 'personnes', 1),
('Créativité & innovation', 'Stimuler les idées, les expérimentations et les initiatives architecturales.', 'ampoule', 2),
('Formation & transmission', 'Développer les compétences à travers le tutorat, les ateliers et les formations.', 'diplome', 3),
('Ouverture & engagement', 'Créer des liens avec les professionnels et participer à des initiatives solidaires locales.', 'globe', 4);

-- Bureau exécutif (ajouté seulement si la personne n'y est pas déjà)
insert into public.bureau (nom, poste, pole, ordre)
select v.nom, v.poste, v.pole, v.ordre
from (values
  ('Ngala Dieng', 'Président', 'direction', 1),
  ('Henry Moustapha Ngom', 'Secrétaire', 'direction', 2),
  ('Aïcheitou Didy Ndiaye', 'Trésorière', 'direction', 3),
  ('Fatima Bintou Sy', 'Responsable Communication', 'image', 1),
  ('Seynabou Kâ', 'Responsable Relations Alumni', 'image', 2),
  ('Ndeye Marème Ndiaye', 'Responsable Relations Extérieures', 'image', 3),
  ('Seydy Khalifa Ababacar Khoule', 'Ambassadeur L3', 'image', 4),
  ('Mame Yacine Thiam', 'Ambassadrice L2', 'image', 5),
  ('Aminata Watt', 'Ambassadrice L1', 'image', 6),
  ('Moussa Dieye', 'Événementiel & Sorties', 'projets', 1),
  ('Rokhaya Dème', 'Logithèque & Tutorat', 'projets', 2),
  ('Abibatou Bodiang', 'Expositions & Éditions', 'projets', 3),
  ('Serigne Abdoul Aziz Gueye', 'Matériauthèque & Éco-conception', 'projets', 4),
  ('Fily Diallo Lô', 'Concours & Projets Spéciaux', 'projets', 5),
  ('Abla Favour', 'Web & Archivage Numérique', 'projets', 6),
  ('Mariama Ndiaye', 'Logistique & Ateliers', 'projets', 7),
  ('Monsieur Malick Gueye', 'Enseignant référent · Parrain officiel du club', 'accompagnement', 1),
  ('Monsieur Ibrahima Niang', 'Enseignant référent', 'accompagnement', 2)
) as v(nom, poste, pole, ordre)
where not exists (select 1 from public.bureau b where b.nom = v.nom);

-- Vérification rapide
select pole, count(*) from public.bureau group by pole order by pole;
