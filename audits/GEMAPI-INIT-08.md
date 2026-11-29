# GEMAPI-INIT-08 — Mutations en ligne du modèle v0.7.0

Point de départ local `8b0b347` sur `development`. Le SQL, les concessions des trois profils et le plugin QGIS sont ceux de MODEL-07. Les deux dépôts donneurs restent des sources en lecture seule. Les tests reconstruisent des bases sur sockets privées dans des répertoires temporaires. Les médias de navigateur ont également leur propre répertoire jetable.

## Composants et périmètre

Carte raccorde son menu Créer, ses fiches, le panneau terrain, EntityFormView, EntityFormSession, RelationSelector, le dessin Leaflet, Leaflet.Editable, l’acquisition GPS et le bus Carte/Base. Base conserve le contrôleur de fiche et possède une disposition d’édition desktop distincte. Les formulaires historiques dont les champs visaient SIRS restent en source. Le registre fermé des champs v0.7.0 et les deux adaptateurs d’écran évitent de réactiver ces anciens contrats. Les observations et les photographies gardent leurs galeries en consultation. La lecture des deux photos d’une prestation utilise les routes de consultation existantes.

Le serveur adapte les destinations HTTP aux colonnes admises et aux relations du modèle. PostgreSQL calcule l’auteur, les versions, les références géographiques, les mesures et la localisation effective. Les requêtes utilisent l’identité individuelle. L’insertion composée digue/repère, les associations et les conflits sont transactionnels. Le dépôt utilise le stockage privé des médias et une publication atomique du fichier avant l’attachement SQL. Le rapprochement est documenté dans le [contrat des mutations](../docs/GEMAPI-MUTATIONS.md).

## Familles ouvertes

| Famille | Collection de création | Modification de fiche | Suppression qualifiée par contrat |
|---|---|---|---|
| systemes | `POST /api/systemes-endiguement` | `PUT /api/systemes-endiguement/{systeme_id}` | Fermée |
| digues | `POST /api/digues` | `PUT /api/digues/{digue_id}` | DELETE sur la fiche |
| digues_reperes | Avec la digue | `PUT /api/digues-reperes/{identifier}` | Fermée |
| troncons | `POST /api/troncons` | `PUT /api/troncons/{troncon_id}` | Fermée |
| cours_eau | `POST /api/cours-eau` | `PUT /api/cours-eau/{identifier}` | Fermée |
| ah | `POST /api/amenagements-hydrauliques` | `PUT /api/amenagements-hydrauliques/{identifier}` | Fermée |
| ah_ouvrage | `POST /api/ah-ouvrage` | `PUT /api/ah-ouvrage/{identifier}` | Fermée |
| ah_stockage | `POST /api/zones-stockage` | `PUT /api/zones-stockage/{identifier}` | Fermée |
| ah_sections | `POST /api/ah-sections` | `PUT /api/ah-sections/{identifier}` | Fermée |
| sites_terrestres | `POST /api/sites-terrestres` | `PUT /api/sites-terrestres/{identifier}` | Fermée |
| mobilier | `POST /api/mobilier` | `PUT /api/mobilier/{mobilier_id}` | Fermée |
| vegetation | `POST /api/vegetation` | `PUT /api/vegetation/{identifier}` | Fermée |
| cheminements | `POST /api/cheminements` | `PUT /api/cheminements/{identifier}` | Fermée |
| ouvrages_particuliers | `POST /api/ouvrages-particuliers` | `PUT /api/ouvrages-particuliers/{identifier}` | Fermée |
| equipements_mesure | `POST /api/equipements-mesure` | `PUT /api/equipements-mesure/{identifier}` | Fermée |
| ouvrages_hydrauliques | `POST /api/ouvrages-hydrauliques` | `PUT /api/ouvrages-hydrauliques/{identifier}` | Fermée |
| prestations | `POST /api/prestations` | `PUT /api/prestations/{identifier}` | DELETE sur la fiche |
| desordres | `POST /api/desordres` | `PUT /api/desordres/{desordre_id}` | Fermée |
| observations | `POST /api/observations` | `PUT /api/observations/{observation_id}` | Fermée |
| photos | `POST /api/photos` | `PUT /api/photos/{photo_id}` | DELETE sur la fiche |

Une saisie terrain couvre 20 familles, avec 19 collections autonomes et une création de repère indissociable de celle de la digue. Trois suppressions et deux actions de média complètent les 39 POST/PUT de famille. L’archivage d’un désordre modifie sa date de fin. Les généralités SQL et l’administration restent fermées.

## Différentiel des 100 opérations précédemment fermées

Sur les 144 couples initiaux, 44 restent ouverts pour consulter, 28 sont adaptés en écriture, 72 sont toujours fermés. Les lignes ci-dessous couvrent les 100 concernés. Les opérations de lecture précédemment ouvertes sont détaillées dans [INIT-07C](GEMAPI-INIT-07C.md). Les routes complémentaires de formulaire, de recherche de références et de média figurent dans le contrat des mutations.

| Méthode et chemin historiques | Décision INIT-08 |
|---|---|
| `GET /api/admin/basemap-caches` | Fermée. Service technique indépendant du contrat de mutation. |
| `GET /api/admin/diagnostics` | Fermée. Service technique indépendant du contrat de mutation. |
| `POST /api/ai/chat` | Fermée. Qualification SQL/IA distincte. |
| `GET /api/amenagements-hydrauliques` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `POST /api/amenagements-hydrauliques` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/amenagements-hydrauliques/relations/options` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `PUT /api/amenagements-hydrauliques/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/amenagements-hydrauliques/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `POST /api/cheminements` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/cheminements/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/cheminements/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/coordinates/transform` | Fermée. Service technique indépendant du contrat de mutation. |
| `GET /api/data/desordres` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `POST /api/data/desordres/query` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `POST /api/desordres` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/desordres/{desordre_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/desordres/{desordre_id}/endpoints` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `PUT /api/desordres/{desordre_id}/geometry` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `GET /api/desordres/{desordre_id}/objets-associes` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/desordres/{desordre_id}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `PUT /api/desordres/{desordre_id}/reperage` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `POST /api/digues` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/digues/{digue_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/elements-morphologiques-lit` | Fermée. Famille absente de la v0.7.0. |
| `POST /api/elements-morphologiques-lit` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/elements-morphologiques-lit/{element_id}` | Fermée. Famille absente de la v0.7.0. |
| `PUT /api/elements-morphologiques-lit/{element_id}` | Fermée. Famille absente de la v0.7.0. |
| `POST /api/equipements-mesure` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/equipements-mesure/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/equipements-mesure/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/geometry-capabilities/{resource}` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `GET /api/hydrometrie/sites` | Fermée. Service technique indépendant du contrat de mutation. |
| `POST /api/lidar/blocks/v1/plan` | Fermée. Service technique indépendant du contrat de mutation. |
| `POST /api/lidar/blocks/v1/read` | Fermée. Service technique indépendant du contrat de mutation. |
| `POST /api/lidar/masks/v1` | Fermée. Service technique indépendant du contrat de mutation. |
| `GET /api/lidar/policy` | Fermée. Service technique indépendant du contrat de mutation. |
| `GET /api/meteo/precipitations` | Fermée. Service technique indépendant du contrat de mutation. |
| `GET /api/meteo/precipitations/echances` | Fermée. Service technique indépendant du contrat de mutation. |
| `POST /api/mobilier` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/mobilier/{mobilier_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/mobilier/{mobilier_id}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `POST /api/observations` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/observations/{observation_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/offline-scope` | Fermée. Ancien protocole de projection et de journal, traité séparément en INIT-09. |
| `GET /api/offline-scope/pinned/{resource}/{identifier}` | Fermée. Ancien protocole de projection et de journal, traité séparément en INIT-09. |
| `POST /api/ouvrages-particuliers` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/ouvrages-particuliers/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/ouvrages-particuliers/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/patrimoine/geometries/v1` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/photo-uploads/{photo_id}/{sha256}` | Fermée. Remplacée par le transfert privé rattaché à une fiche et à sa révision. |
| `PUT /api/photo-uploads/{photo_id}/{sha256}` | Fermée. Remplacée par le transfert privé rattaché à une fiche et à sa révision. |
| `POST /api/photos` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/photos/{photo_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/photos/{photo_id}/localisation` | Fermée. La photographie tire sa localisation de ses relations. |
| `GET /api/photos/{photo_id}/localisation-options` | Fermée. La photographie tire sa localisation de ses relations. |
| `POST /api/prestations` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/prestations/relations/options` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `PUT /api/prestations/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/prestations/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/referentiels/categories-desordre` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/referentiels/types-desordre` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/referentiels/{catalog}` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/reseaux-techniques` | Fermée. Famille absente de la v0.7.0. |
| `POST /api/reseaux-techniques` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/reseaux-techniques/{identifier}` | Fermée. Famille absente de la v0.7.0. |
| `PUT /api/reseaux-techniques/{identifier}` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/reseaux-techniques/{identifier}/observations` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/resource-events` | Fermée. Ancien protocole de projection et de journal, traité séparément en INIT-09. |
| `GET /api/resource-events/head` | Fermée. Ancien protocole de projection et de journal, traité séparément en INIT-09. |
| `GET /api/resource-events/stream` | Fermée. Ancien protocole de projection et de journal, traité séparément en INIT-09. |
| `GET /api/sql/presets` | Fermée. Qualification SQL/IA distincte. |
| `POST /api/sql/query` | Fermée. Qualification SQL/IA distincte. |
| `POST /api/systemes-endiguement` | Adaptée et ouverte sous droits SQL individuels. |
| `PUT /api/systemes-endiguement/{systeme_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `POST /api/territoire-administratif/import` | Fermée. Import territorial hors de la saisie des familles validées. |
| `POST /api/troncons` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/troncons-lit` | Fermée. Famille absente de la v0.7.0. |
| `POST /api/troncons-lit` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/troncons-lit/options` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/troncons-lit/{troncon_lit_id}` | Fermée. Famille absente de la v0.7.0. |
| `PUT /api/troncons-lit/{troncon_lit_id}` | Fermée. Famille absente de la v0.7.0. |
| `POST /api/troncons-lit/{troncon_lit_id}/caracteristiques/{famille}` | Fermée. Famille absente de la v0.7.0. |
| `PUT /api/troncons-lit/{troncon_lit_id}/caracteristiques/{famille}/{component_id}` | Fermée. Famille absente de la v0.7.0. |
| `GET /api/troncons/options` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `PUT /api/troncons/{troncon_id}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/troncons/{troncon_id}/geometrie-bornage` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `GET /api/troncons/{troncon_id}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `GET /api/troncons/{troncon_id}/position-reperage` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `GET /api/troncons/{troncon_id}/reperage` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `PUT /api/troncons/{troncon_id}/reperage` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `GET /api/troncons/{troncon_id}/reperage-options` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `POST /api/troncons/{troncon_id}/reperage/calcul` | Fermée. Saisie des géométries ou du repère par le contrat de famille v0.7.0. |
| `POST /api/vegetation` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/vegetation/relations/options` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `PUT /api/vegetation/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/vegetation/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `POST /api/zones-stockage` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/zones-stockage/relations/options` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |
| `PUT /api/zones-stockage/{identifier}` | Adaptée et ouverte sous droits SQL individuels. |
| `GET /api/zones-stockage/{identifier}/observations` | Fermée. La consultation et les sélecteurs utilisent les projections explicites de Carte, Base ou du formulaire. |

## Contrôles d’intégrité et de sécurité observés

| Vérification | Résultat sur ressources jetables |
|---|---|
| SQL et HTTP du modèle, de Carte et de Base | 21 tests et 222 sous-cas réussis lors de la recette conjointe. Installation PostGIS séparée du schéma métier nommé `Carte d'essai`. |
| Authentification, sessions, routes fermées, mutations, formulaires et hydrométrie | 67 tests et 218 sous-cas réussis sur les suites actives. Les compteurs recoupent les tests SQL de la ligne précédente. |
| Rattachements | 15 couples élément/parent, 10 cibles de prestations, 12 parents d’observations. Trois associations N:N du désordre et six cibles de lien d’ouvrage hydraulique. Les requêtes invalides laissent l’état précédent intact. |
| Concurrence et attribution | Un second client PostgreSQL tient le verrou et écrit pendant l’édition web. L’ancienne révision est refusée en 409. Un retrait de lien périmé annule les retraits précédents du lot. Contrôle de `modifie_par` après écriture sous Patrimoine et Prestations. Le second client reproduit une écriture SQL directe, sans lancer QGIS. |
| Médias | Empreinte incorrecte, indisponibilité du stockage, relecture des octets, remplacement concurrent, détachement, conservation de l’original et rapprochement. Colonnes spécifiques des prestations vérifiées séparément. |
| JavaScript hérité | Huit fichiers de tests réussis pour le cycle de formulaire, le dessin, les fonds et les styles. |
| Performance locale indicative | Création d’une prestation via HTTP 199 ms pendant la recette combinée. Sur 4 012 sites, deux pages Carte de 500 objets ont pris 819 ms et la page 40 de Base avec végétation 676 ms. Mesures de développement incluant l’admission, sans engagement de temps de réponse distant. |

Les deux anciens tests de formulaires contrôlent désormais l’hôte réellement monté, ses sections et la géométrie facultative du désordre. Le test hydrométrique conserve le contrôle du producteur territorial et vérifie le refus de la route différée. L’ancien `webapp/tests/test_auth.py` ne peut être collecté car il importe le module multibase retiré `digues_app.control.auth`. La qualification courante de l’authentification porte sur `test_auth_http.py`, `test_session_registry.py` et les sessions SCRAM des tests intégrés.

Les brouillons de l’onglet se suspendent sur perte de session. L’identité de reprise dépend du rôle PostgreSQL réellement admis, de la base, du schéma, du démarrage PostgreSQL et du processus web. Le compte public partagé a en plus un cloisonnement par session. La réouverture après fermeture complète relève du coffre personnel d’INIT-09. Les sélections, géométries et originaux non confirmés restent à vérifier après une coupure survenue durant une écriture. La qualification GPS utilise une position simulée dans Chromium.

### Point de passage vers INIT-09

Les six parcours Chromium Carte/Base de non-régression et les cinq parcours de saisie ont réussi ensemble sur un cluster reconstruit. Ils couvrent le passage Carte → Base → Carte, la sélection de commandes selon le profil, la position GPS simulée, le dessin d’une surface, l’envoi et la relecture d’un JPEG, le retour après coupure et le changement d’utilisateur avec un brouillon et un original. La suppression positive du couple digue/repère a également réussi sur une nouvelle base (un test, 20 sous-cas de familles). Les essais précédents ont permis de corriger l’attente de la position GPS, l’isolation du répertoire média de test et deux attentes navigateur portant sur des résultats encore en chargement. Le matériel GPS réel reste à qualifier.

Le commit applicatif INIT-08 est `bb3dc58`. Les critères de passage sur les mutations, l’identité SQL, les permissions et les conflits sont satisfaits. Le protocole historique de reçu transactionnel reste à étudier séparément pour les émissions différées.

La recette Chromium étendue a ensuite réussi ses **19 parcours en 6 minutes** sur la même instance jetable (Carte, Base, shell et édition).
