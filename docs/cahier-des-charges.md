**Cahier des charges**

Plateforme de stockage et vitrine du Club Architecture UAM — Version 1

Rédigé par Gora Dieng · 21 novembre 2026

# 1. Objectif

Une plateforme belle et facile à explorer pour stocker, montrer et
retrouver les travaux de la filière (plans, maquettes 3D, cartes,
rendus, présentations), avec une vitrine publique du club.

- **Adresse** : clubarchi-uam.vercel.app (gratuite).

- **Utilisateurs** : environ 200 personnes. Interface pensée d'abord
  pour PC, adaptée au téléphone. Français seulement.

- **Identité** : logo en cours de création. Style minimaliste de type
  agence d'architecture (beaucoup de blanc, typographie forte, travaux
  mis en avant) ; couleurs adaptées au logo.

# 2. Profils et droits

|                                  | **Visiteur**                          | **Compte externe**          | **Membre (@uam.edu.sn)**                      | **Admin**          |
|----------------------------------|---------------------------------------|-----------------------------|-----------------------------------------------|--------------------|
| Inscription                      | —                                     | Libre, active tout de suite | Libre, active tout de suite                   | Nommé par un admin |
| Vitrine                          | Voit                                  | Voit                        | Voit                                          | Modifie            |
| Travaux                          | Vignettes floutées + « Connecte-toi » | Consulte les aperçus        | Consulte + télécharge                         | Tout               |
| Proposer un travail              | Non                                   | Non                         | Oui (validation admin)                        | Oui                |
| Modifier / supprimer son travail | Non                                   | Non                         | Oui, sans nouvelle validation ; admin notifié | Tout               |
| Favoris                          | Non                                   | Oui                         | Oui                                           | Oui                |
| Espace admin                     | Non                                   | Non                         | Non                                           | Oui                |

- Un admin peut **bloquer ou rétrograder** un compte et attribuer un
  **badge « Enseignant »**.

- Les enseignants ont une adresse @uam.edu.sn : ils entrent comme
  membres.

# 3. Travaux et fichiers

- **Un travail = plusieurs fichiers** + une **image de couverture**
  choisie par l'auteur.

- **Champs obligatoires** : titre, auteur (rempli automatiquement),
  logiciel (deviné à partir de l'extension, modifiable), année d'étude
  (pré-remplie depuis le profil), au moins un tag.

- **Champs facultatifs** : description, co-auteurs.

- **Tags** : choisis dans une liste gérée par les admins.

- **Types** : Plans 2D · Maquettes 3D · Cartes/SIG · Rendus/images ·
  Présentations · Documents.

- **Formats acceptés** : DWG, DXF, RVT, SKP, 3DM, IFC, GLB/OBJ, PDF,
  images (JPG, PNG, TIFF), shapefile (.zip obligatoire, contenu
  vérifié), GeoJSON, KML, GeoTIFF, PPTX.

- **Taille maximale** : 500 Mo par fichier, réglable par un admin.

- **Envoi** direct vers Backblaze, découpé en morceaux, qui reprend
  après une coupure de connexion. Barre de progression avec temps
  restant.

- **DWG, RVT, SKP et PPTX** : un export PDF ou une image est obligatoire
  à l'envoi ; ce fichier sert d'aperçu.

# 4. Parcours de validation

1.  Le membre envoie son travail, qui passe au statut **« En attente
    »**.

2.  L'admin reçoit une **notification dans le site et un email**.

3.  L'admin **valide** (le travail devient visible) ou **refuse avec un
    motif** (le membre est notifié).

4.  Si le membre modifie un travail publié, la modification apparaît
    tout de suite ; l'admin est notifié par email et peut **revenir à la
    version précédente** en un clic.

# 5. Explorer et rechercher

- Grille de vignettes, **classée par type puis par date d'import** (les
  plus récents d'abord).

- **Filtres** : type, année d'étude, logiciel, tags.

- **Recherche** sur le titre et les tags.

- **Page d'un travail** : couverture, informations, liste des fichiers
  avec aperçus, bouton « Télécharger tout (ZIP) » pour les membres.

- Pages **Mes favoris** et **Mes travaux** (avec leur statut).

# 6. Aperçus intégrés

| **Format**              | **Aperçu**                               |
|-------------------------|------------------------------------------|
| PDF                     | Visionneuse avec zoom                    |
| Images                  | Zoom profond (lecture des cotes d'un A0) |
| IFC, 3DM, GLB/OBJ       | Maquette 3D manipulable                  |
| DXF                     | Plan 2D zoomable                         |
| GeoJSON, KML, shapefile | Affichage sur une carte                  |
| DWG, RVT, SKP, PPTX     | Via l'export PDF ou image obligatoire    |

**Point à confirmer** : pour afficher une maquette 3D ou un DXF, le
navigateur charge le vrai fichier. Choix retenu par défaut : les comptes
externes ne voient que les aperçus images et PDF ; les visionneuses 3D,
DXF et cartes sont réservées aux membres.

# 7. Actions et gestion

- **Corbeille de 10 jours** : restauration par l'auteur ou un admin,
  puis suppression définitive automatique.

- **Versions** : seule la version précédente est conservée ; les plus
  anciennes sont supprimées.

- **Notifications** dans le site pour tout le monde. **Email aux
  admins** uniquement pour : nouveau travail à valider, travail modifié,
  alerte de stockage.

- **Journal d'activité** complet pour les admins : envois,
  modifications, suppressions, téléchargements, validations.

- Pas de quota par membre : la taille maximale par fichier et les
  alertes de stockage suffisent en V1.

# 8. Espace admin

- File de validation : en attente, validés, refusés.

- Gestion des comptes : bloquer, rétrograder, promouvoir admin, badge
  enseignant.

- Gestion des tags et de la taille maximale des fichiers.

- Journal d'activité.

- **Tableau de bord du stockage** : Go utilisés, coût estimé, seuil
  d'alerte réglable.

- **Modification de la vitrine sans coder** : textes, événements,
  actualités, travaux mis en avant.

# 9. Vitrine publique

- **Accueil** : présentation courte et travaux mis en avant (choisis par
  les admins).

- **Le club** : mission, historique.

- **Bureau** : photos et rôles des responsables.

- **Événements et actualités** : expositions, sorties, conférences.

- **Contact** : email, réseaux sociaux.

- **Comment contribuer** : s'inscrire, envoyer un travail, exporter un
  PDF depuis AutoCAD, Revit ou SketchUp.

- **Règlement d'utilisation** : ce qu'on peut publier, droits d'auteur
  des étudiants.

# 10. Choix techniques

- **Next.js + TypeScript + Tailwind**, hébergé sur Vercel.

- **Supabase** : base de données Postgres, comptes (règle @uam.edu.sn),
  règles d'accès au niveau de la base, sauvegarde quotidienne.

- **Backblaze B2** : bucket privé ; fichiers servis uniquement par des
  liens temporaires signés, générés selon le rôle de la personne.

- **Envoi** : Uppy avec envoi multipart direct vers B2, reprise après
  coupure.

- **Visionneuses** : pdf.js, OpenSeadragon (zoom profond), three.js +
  web-ifc + rhino3dm (3D), dxf-viewer (DXF), MapLibre + shpjs (cartes).

- **ZIP** généré dans le navigateur (évite les limites de Vercel).

- **Emails** : Resend (offre gratuite).

- **Tâches automatiques** : vidage de la corbeille, purge des anciennes
  versions, alerte de stockage.

- **Tables principales** : profiles, works, work_coauthors, files
  (version précédente + lien vers l'aperçu), tags, work_tags, favorites,
  notifications, activity_log, pages, events.

# 11. Coûts

| **Poste**                           | **Coût**                                                    |
|-------------------------------------|-------------------------------------------------------------|
| Vercel, Supabase, Resend            | 0 \$ (offres gratuites)                                     |
| Backblaze B2                        | 0 \$ jusqu'à 10 Go, puis environ 6,95 \$ par To et par mois |
| Estimation 1re année (200 à 400 Go) | Environ 1,50 à 3 \$ par mois                                |
| Nom de domaine                      | 0 \$ (adresse .vercel.app)                                  |

**Paiement** : par le club, avec la carte virtuelle Visa de Wave. À
tester sur Backblaze avant de dépasser les 10 Go gratuits, et garder un
solde suffisant pour le prélèvement mensuel.

# 12. Responsabilités

- **Admins du club** : validation des travaux, gestion des comptes, des
  tags et de la vitrine.

- **Gora Dieng** : développement et correction des bugs.

- **Délai** : pas de date limite fixée.

# 13. Reporté en V2

- Conversion automatique des DWG.

- Aperçu GeoTIFF sur carte.

- Commentaires et liens de partage.

- Mode sombre et accessibilité avancée.

- Recherche dans le texte des PDF.

- Deuxième sauvegarde des fichiers chez un autre fournisseur.

- Nom de domaine personnalisé.

# 14. Ordre de construction

1.  Projet Next.js + Supabase : comptes, règle @uam.edu.sn, rôles.

2.  Bucket B2 privé + envoi multipart avec reprise.

3.  Création d'un travail (formulaire, fichiers, couverture) + statut «
    En attente ».

4.  Espace admin : validation et refus, comptes, tags.

5.  Grille d'exploration, filtres, recherche, page d'un travail,
    favoris.

6.  Visionneuses : PDF et images d'abord, puis 3D, DXF, cartes.

7.  Corbeille, versions, notifications, emails, journal d'activité.

8.  Vitrine et contenu modifiable par les admins.

9.  Tableau de bord du stockage + alertes.

10. Tests avec quelques membres, puis lancement.
