# GEMAPI-INIT-07C — Consultation de Base

Base consulte le modèle v0.7.0 sur la connexion PostgreSQL individuelle. La page propose les statistiques de l’instance, un constructeur de Vues à 19 racines, les fiches de 21 familles et les restitutions de lecture. La validation humaine porte sur l’ergonomie de ces parcours.

## État de départ

Le travail a commencé sur `development` à `5fcd814`. Les corrections visuelles d’INIT-07B étaient présentes dans le répertoire de travail. Le commit `9df7ece` les conserve avec leurs tests et leurs modifications documentaires. Les contrôles portent sur le SVG Tabler Search dans l’en-tête, la recherche à la demande, la légende Éléments patrimoniaux et le parent réel des trois familles. Les 15 combinaisons ont également été contrôlées dans le constructeur de Base. Les contraintes SQL empêchent l’absence de parent et les parents simultanés.

Pendant le chantier, la branche a reçu le commit indépendant `bfea120`, également observé sur la référence locale `origin/development`. Il versionne `.env.example`. Le champ de clé Infoclimat de cet exemple est vide. La configuration privée locale est ignorée par Git. Le changement préexistant de `compose.yaml`, le rapport `audits/GEMAPI-ENV-LOCAL.md` et le document non suivi `GEMAPI-ROADMAP.md` à la racine sont extérieurs aux commits 07C. Les deux sources voisines ont été observées en lecture seule à `ebd35689` et `90bf369`.

## Transformation de l’existant

| Mécanisme conservé | Adaptation livrée |
| --- | --- |
| En-tête commun, menus Statistiques, Vues, Outils, Patrimoine, Paramètres, Aide et commutateur Carte/Base | Montage du menu Base dans le shell après admission. SQL reste indiqué comme indisponible. Les modules d’édition, d’IA et de synchronisation sont conservés pour une qualification ultérieure. |
| Statistiques et blocs de synthèse | Comptage des identités de chacune des 19 tables racines, sans jointure multiplicative. Le suivi inclut les désordres actifs et archivés. |
| Constructeur `data-view-builder.js` | Racine explicite, groupes de familles, colonnes reliées ajoutées et retirées, filtres, tri par en-tête, recherche, chargement progressif, sélection et export. Une page contient 100 lignes dans l’interface. Les préférences de colonnes et de racine sont propres au compte. |
| Fiches desktop, registre, contrôleur, vue en sections, pile de navigation | Les descripteurs exposent les champs publics de la v0.7.0. La fiche utilise la largeur du bureau, replie l’audit et propose les actions Retour et Voir sur Carte en en-tête. Les relations et les médias sont chargés à la demande. Les cellules de désignation permettent aussi de suivre une relation et de revenir à la ligne racine. |
| Panneau Patrimoine, sélection des tronçons, bus inter-pages, liens profonds | Base reçoit les quatre branches et les identités de Carte. Le chemin système → digue → tronçon reste disponible. La sélection peut être synchronisée entre onglets du même contexte. Une navigation Carte dans le même onglet conserve dans l’historique le contexte, la définition de la vue et l’identité à retrouver. La page relit les données au retour. |
| Exports et rapports | Les contrôleurs existants sollicitent les routes historiques. Le GeoPackage utilise GDAL, le PDF utilise le modèle et le moteur de rapport hérités, le catalogue assemble les fiches par identité distincte. |
| Formulaires, SQL/IA et outils hors ligne | Les anciennes commandes de mutation, de projection métier hors ligne et les familles Digues sans correspondance sont écartées de la consultation active. Les sources et les témoins utiles à la suite restent dans le dépôt. |

Le démarrage historique de `data-view.js` liait l’affichage à la session multibase, aux mutations et à la projection hors ligne. L’adaptation porte sur le montage de ses contrôleurs. Le transport `base-access.js` sérialise les lectures et rejette les réponses d’un contexte périmé. `base_reads.py` définit les projections et chemins admissibles, `base_routes.py` adapte le transport et `base_reports.py` traduit les relations v0.7.0 pour le moteur de rapport. Aucun changement du DDL, des concessions ni du plugin QGIS.

## Racines et fiches

| Groupe des Vues | Racines |
| --- | --- |
| Hydrographie | Cours d’eau |
| Systèmes d’endiguement | Systèmes, digues, tronçons |
| Aménagements hydrauliques | Aménagements, ouvrages d’aménagement, zones de stockage, sections référencées |
| Milieux terrestres | Sites terrestres |
| Éléments patrimoniaux | Végétation, mobilier, cheminements |
| Ouvrages et équipements | Ouvrages hydrauliques, ouvrages particuliers, équipements de mesure |
| Interventions | Prestations |
| Suivi | Désordres, observations, photographies |

Les communes et repères complètent les familles consultables par lien. Les associations et référentiels alimentent les fiches, les désignations et les filtres. Un élément patrimonial a un seul parent effectif parmi site, tronçon, ouvrage d’aménagement, stockage ou section. Le regroupement des tableaux sert à parcourir les familles.

La recherche s’applique aux valeurs affichées et à l’identité. Le filtre exact sur une colonne liée garde la racine lorsqu’au moins un objet lié correspond. Les identités multiples sont regroupées avant de croiser d’autres branches. Le tri départage les ex æquo par UUID. Le filtre communal réutilise l’intersection de Carte. Le masquage patrimonial respecte les objets qui gardent un chemin visible. La vue initiale Désordres inclut tous les états et permet de les filtrer. L’observation et la photographie ont chacune leur accès direct.

## Restitutions et frontières

- **CSV** — UUID de la racine, colonnes demandées, ordre et filtres du tableau. Une sélection explicite restreint l’export. Les champs texte commençant par un opérateur de formule sont protégés lors de la sérialisation.
- **GeoPackage** — Une ligne attributaire par identité dans `vue_resultats`. Les couches spatiales reprennent les géométries natives en EPSG:3950. Le contrôle compare le WKB des entités exportées à PostgreSQL. Les objets sans géométrie conservent leur ligne et l’origine de localisation. La vue `prestations_carte` fournit la géométrie effective.
- **PDF de désordre** — Le modèle conserve description, historique, photographie disponible et localisation. Il distingue le tracé du tronçon et le véritable point du désordre. Les tableaux peuvent se prolonger sur les pages suivantes. Le catalogue de système, digue, tronçon ou aménagement conserve les motifs directs, par descendant et par association explicite. Un désordre dont la géométrie croise le patrimoine sans rattachement est exclu. Un catalogue vide rend ses métadonnées et retourne 404 à la demande du PDF.
- **Accès** — Le shell anonyme garde son invite de connexion. Les lectures revalident l’admission et les privilèges du demandeur. Les POST vérifient origine et CSRF. Le CSV, le GeoPackage et le PDF libèrent la transaction avant le traitement du fichier, puis revérifient l’admission. Une révocation ferme l’accès aux données. Les réponses privées sont exclues du cache navigateur et du Service Worker.
- **Bornes** — 100 colonnes, 2 000 lignes par page API, 2 000 identités dans une sélection explicite, 10 000 lignes par export et 500 désordres par catalogue. Un dépassement d’export demande d’affiner les filtres. Chaque lecture opère sous un instantané de transaction. Le tableau et un export ultérieur reflètent les modifications validées entre ces deux lectures.

## Qualification et performances

Les qualifications SQL et Chromium reconstruisent le jeu fictif dans un cluster à socket privé et à authentification SCRAM. PostGIS réside dans un schéma séparé et le nom du schéma métier contient un espace et une apostrophe. Les tests utilisent successivement les trois profils et des témoins synthétiques dans ce seul cluster.

| Suite | Résultat et objet |
| --- | --- |
| PostgreSQL et HTTP Base | 6 tests et 79 sous-cas réussis. Tous les champs de chacune des 19 racines et les colonnes de familles compatibles ont été lus avec chacun des trois profils. Tri, déduplication, sélection, filtres, CSV, contenu natif du GeoPackage, rapports, refus sans session et révocation. |
| PostgreSQL et HTTP Carte | 8 tests et 81 sous-cas réussis. Les 15 cas famille/parent sont contrôlés dans les géométries, la fiche, les relations, l’arbre et la projection de Base. Six insertions invalides sont refusées par les contraintes du modèle. Les 100 routes historiques encore fermées ont été essayées avec session. |
| Témoins d’interface et de session | 51 tests et 156 sous-cas réussis. Cinq témoins supplémentaires et deux sous-cas couvrent le texte de formule, les caractères spéciaux, l’export au-delà d’une page, le refus au-delà du plafond et la pagination de 90 observations avec du texte long dans un PDF. |
| Catalogue et PDF hérités | 16 tests réussis après extraction de la fixture HTTP de boucle locale commune. Les assertions sur les fichiers, le catalogue et les médias sont conservées. Un témoin supplémentaire vérifie que la lecture d’une photographie est refusée si le propriétaire du média diffère. |
| JavaScript | 7 fichiers de tests réussis sous Node, dont isolation du contexte, ordre Leaflet, styles, fiches, couverture du registre et fonds de carte. |
| Chromium | 14 scénarios réussis en une série de 5,2 minutes, dont 2 pour Base, 4 pour Carte et 8 pour le shell. Le parcours Vues → fiche → Carte → retour a retrouvé la ligne sélectionnée. |
| Échecs historiques | Les deux témoins du HTML statique des formulaires terrain et celui du symbole historique `fetch_hydrometric_sites` échouent encore comme dans INIT-07B. Ils sont conservés. |

Sur la dernière série Base, la médiane de cinq requêtes HTTP locales avec admission et restitution, sur la machine partagée avec les autres essais, a été de 137 ms pour les statistiques, 201 ms pour la vue Site/Végétation, 176 ms pour la fiche site, 294 ms pour ses relations, 130 ms pour le CSV et 276 ms pour le GeoPackage. L’essai étendu à 4 012 sites a chargé 100 identités à l’offset 3 900 en 262 ms, avec tri et colonne liée. Ces mesures ne préjugent pas des volumes institutionnels ni de la latence physique distante. Le serveur agrège les compteurs en une requête et les valeurs liées dans la requête de page. La projection à la demande désactive le JIT pour cette transaction afin d’éviter le coût de compilation des combinaisons de colonnes.

Les premiers essais ont révélé une annulation intempestive de la recherche territoriale liée au même identifiant de requête que la couche Communes, un calcul de fichier pouvant dépasser le délai d’inactivité SQL et la suppression de l’état de retour lors de `pagehide`. Les corrections ont été rejouées sur les parcours concernés. Deux attentes Chromium suivent désormais la réponse HTTP de l’arbre et de la fiche système avant de vérifier leur contenu. Les échecs historiques inchangés concernent `test_entity_forms_share_presentation_without_merging_panel_types`, `test_troncon_and_disorder_creation_explain_and_enforce_geometry` et `test_neutral_endpoint_is_the_canonical_route`.

[Statistiques](captures/INIT-07C/statistiques.png) · [Constructeur et export des prestations](captures/INIT-07C/vues-prestations.png) · [Fiche de site et enfants directs](captures/INIT-07C/fiche-site.png)

## Rejouer

Depuis le dépôt, avec les dépendances Python du projet, GDAL/OGR, PostgreSQL/PostGIS, le navigateur Playwright et les dépendances Node installés, les commandes suivantes créent et ferment leurs propres ressources. L’utilisateur système doit pouvoir lancer un cluster PostgreSQL local. La recette ne lit pas les paramètres du serveur de démonstration. Dans le banc local, les bindings GDAL du système ont été associés à son NumPy compatible.

```sh
PYTHONPATH=webapp/backend:. python -m pytest -qs tests/model/test_base_consultation.py tests/model/test_map_consultation.py
PYTHONPATH=webapp/backend:. GEMAPI_BASE_CAPTURES=audits/captures/INIT-07C python tests/model/qualify_base_browser.py
```

## Exploitation locale et suite

L’accueil de la démonstration locale est [accessible sur le port 8080](http://127.0.0.1:8080/). La maintenance de ce lot se limite au service applicatif. L’image web `sha256:0c3144d546ea0939183353fec3d22071991d0319bf5513091cfcea758aab82b7` a produit un GeoPackage dans un conteneur isolé sans réseau ni volume. Le nouveau conteneur applicatif `2dbf30950d56` est sain. PostgreSQL `372103a9507b`, Caddy `b65cffb978d0` et le renderer `57cc1844d489` gardent les identifiants relevés avant le chantier. Le redémarrage du seul processus web impose une nouvelle connexion. L’instance conserve son compte public et le volume PostgreSQL existant. Sept contrôles HTTP anonymes sur chacune des origines localhost et 127.0.0.1 ont vérifié l’accueil, Carte, Base, la santé, le build `970d1bd982a3`, le JavaScript servi et le refus privé de la synthèse. Le JavaScript servi par Caddy a la même empreinte SHA-256 que la source qualifiée. Les essais de données ont été réalisés sur les clusters reconstruits séparément.

La qualification couvre la consultation en ligne et le shell technique. L’édition, les formulaires terrain, la synchronisation métier, SQL/IA et l’ouverture publique de la démonstration restent à qualifier dans leurs chantiers respectifs. La refonte du jeu fictif reste différée. Tester les volumes et débits d’une installation cible, les gros catalogues et la latence intermachine avant exploitation institutionnelle.

Révisions locales du chantier : `9df7ece` pour le reliquat Carte, `6238ec3` pour les lectures et restitutions et `aaddb57` pour l’interface et ses tests, puis `51f44d1` pour les témoins de synchronisation et de pagination PDF et `afdcf72` pour les 16 tests du catalogue et des médias PDF. Le commit « INIT-07C : consigner la qualification de Base et les contrats de lecture » porte ce bilan et les captures.

## Inventaire HTTP

Sur 144 couples historiques, 28 ont été ouverts par Carte et 16 par Base. Les 100 autres restent fermés. Les POST ouverts effectuent uniquement des lectures. La dernière colonne indique les méthodes encore refusées pour le chemin. Les neuf chemins ajoutés en 07B figurent après cet inventaire.

| Chemin historique | Ouvert par Carte | Ouvert par Base | Fermé |
| --- | --- | --- | --- |
| `/api/admin/basemap-caches` | — | — | GET |
| `/api/admin/diagnostics` | — | — | GET |
| `/api/ai/chat` | — | — | POST |
| `/api/amenagements-hydrauliques` | — | — | GET, POST |
| `/api/amenagements-hydrauliques/relations/options` | — | — | GET |
| `/api/amenagements-hydrauliques/{amenagement_id}/desordres/catalogue` | — | GET | — |
| `/api/amenagements-hydrauliques/{amenagement_id}/desordres/catalogue/pdf` | — | GET | — |
| `/api/amenagements-hydrauliques/{identifier}` | GET | — | PUT |
| `/api/amenagements-hydrauliques/{identifier}/observations` | — | — | GET |
| `/api/base-summary` | — | GET | — |
| `/api/cheminements` | GET | — | POST |
| `/api/cheminements/{identifier}` | GET | — | PUT |
| `/api/cheminements/{identifier}/observations` | — | — | GET |
| `/api/coordinates/transform` | — | — | GET |
| `/api/data/desordres` | — | — | GET |
| `/api/data/desordres/query` | — | — | POST |
| `/api/data/export-csv` | — | POST | — |
| `/api/data/export-gpkg` | — | POST | — |
| `/api/data/view-catalog` | — | GET | — |
| `/api/data/view-query` | — | POST | — |
| `/api/desordres` | GET | — | POST |
| `/api/desordres/search` | GET | — | — |
| `/api/desordres/selection` | GET | — | — |
| `/api/desordres/{desordre_id}` | GET | — | PUT |
| `/api/desordres/{desordre_id}/endpoints` | — | — | PUT |
| `/api/desordres/{desordre_id}/geometry` | — | — | PUT |
| `/api/desordres/{desordre_id}/objets-associes` | — | — | GET |
| `/api/desordres/{desordre_id}/observations` | — | — | GET |
| `/api/desordres/{desordre_id}/pdf` | — | GET | — |
| `/api/desordres/{desordre_id}/reperage` | — | — | PUT |
| `/api/digues` | — | — | POST |
| `/api/digues/{digue_id}` | GET | — | PUT |
| `/api/digues/{digue_id}/desordres/catalogue` | — | GET | — |
| `/api/digues/{digue_id}/desordres/catalogue/pdf` | — | GET | — |
| `/api/elements-morphologiques-lit` | — | — | GET, POST |
| `/api/elements-morphologiques-lit/{element_id}` | — | — | GET, PUT |
| `/api/equipements-mesure` | GET | — | POST |
| `/api/equipements-mesure/{identifier}` | GET | — | PUT |
| `/api/equipements-mesure/{identifier}/observations` | — | — | GET |
| `/api/geometry-capabilities/{resource}` | — | — | GET |
| `/api/help/documents` | — | GET | — |
| `/api/help/documents/{document_id}` | — | GET | — |
| `/api/hydrometrie/sites` | — | — | GET |
| `/api/lidar/blocks/v1/plan` | — | — | POST |
| `/api/lidar/blocks/v1/read` | — | — | POST |
| `/api/lidar/masks/v1` | — | — | POST |
| `/api/lidar/policy` | — | — | GET |
| `/api/meteo/precipitations` | — | — | GET |
| `/api/meteo/precipitations/echances` | — | — | GET |
| `/api/mobilier` | GET | — | POST |
| `/api/mobilier/{mobilier_id}` | GET | — | PUT |
| `/api/mobilier/{mobilier_id}/observations` | — | — | GET |
| `/api/observations` | — | — | POST |
| `/api/observations/{observation_id}` | GET | — | PUT |
| `/api/offline-scope` | — | — | GET |
| `/api/offline-scope/pinned/{resource}/{identifier}` | — | — | GET |
| `/api/ouvrages-particuliers` | GET | — | POST |
| `/api/ouvrages-particuliers/{identifier}` | GET | — | PUT |
| `/api/ouvrages-particuliers/{identifier}/observations` | — | — | GET |
| `/api/patrimoine/geometries/v1` | — | — | GET |
| `/api/photo-uploads/{photo_id}/{sha256}` | — | — | GET, PUT |
| `/api/photos` | — | — | POST |
| `/api/photos/{photo_id}` | GET | — | PUT |
| `/api/photos/{photo_id}/content` | GET | — | — |
| `/api/photos/{photo_id}/localisation` | — | — | PUT |
| `/api/photos/{photo_id}/localisation-options` | — | — | GET |
| `/api/prestations` | GET | — | POST |
| `/api/prestations/relations/options` | — | — | GET |
| `/api/prestations/{identifier}` | GET | — | PUT |
| `/api/prestations/{identifier}/observations` | — | — | GET |
| `/api/referentiels/categories-desordre` | — | — | GET |
| `/api/referentiels/types-desordre` | — | — | GET |
| `/api/referentiels/{catalog}` | — | — | GET |
| `/api/reseaux-techniques` | — | — | GET, POST |
| `/api/reseaux-techniques/{identifier}` | — | — | GET, PUT |
| `/api/reseaux-techniques/{identifier}/observations` | — | — | GET |
| `/api/resource-events` | — | — | GET |
| `/api/resource-events/head` | — | — | GET |
| `/api/resource-events/stream` | — | — | GET |
| `/api/sql/presets` | — | — | GET |
| `/api/sql/query` | — | — | POST |
| `/api/systemes-endiguement` | GET | — | POST |
| `/api/systemes-endiguement/{systeme_id}` | GET | — | PUT |
| `/api/systemes-endiguement/{systeme_id}/desordres/catalogue` | — | GET | — |
| `/api/systemes-endiguement/{systeme_id}/desordres/catalogue/pdf` | — | GET | — |
| `/api/territoire-administratif` | GET | — | — |
| `/api/territoire-administratif/import` | — | — | POST |
| `/api/troncons` | GET | — | POST |
| `/api/troncons-lit` | — | — | GET, POST |
| `/api/troncons-lit/options` | — | — | GET |
| `/api/troncons-lit/{troncon_lit_id}` | — | — | GET, PUT |
| `/api/troncons-lit/{troncon_lit_id}/caracteristiques/{famille}` | — | — | POST |
| `/api/troncons-lit/{troncon_lit_id}/caracteristiques/{famille}/{component_id}` | — | — | PUT |
| `/api/troncons/options` | — | — | GET |
| `/api/troncons/{troncon_id}` | GET | — | PUT |
| `/api/troncons/{troncon_id}/desordres/catalogue` | — | GET | — |
| `/api/troncons/{troncon_id}/desordres/catalogue/pdf` | — | GET | — |
| `/api/troncons/{troncon_id}/geometrie-bornage` | — | — | GET |
| `/api/troncons/{troncon_id}/observations` | — | — | GET |
| `/api/troncons/{troncon_id}/position-reperage` | — | — | GET |
| `/api/troncons/{troncon_id}/reperage` | — | — | GET, PUT |
| `/api/troncons/{troncon_id}/reperage-options` | — | — | GET |
| `/api/troncons/{troncon_id}/reperage/calcul` | — | — | POST |
| `/api/vegetation` | GET | — | POST |
| `/api/vegetation/relations/options` | — | — | GET |
| `/api/vegetation/{identifier}` | GET | — | PUT |
| `/api/vegetation/{identifier}/observations` | — | — | GET |
| `/api/zones-stockage` | GET | — | POST |
| `/api/zones-stockage/relations/options` | — | — | GET |
| `/api/zones-stockage/{identifier}` | GET | — | PUT |
| `/api/zones-stockage/{identifier}/observations` | — | — | GET |

### Neuf lectures complémentaires communes

- `GET /api/consultation/catalogue-carte`
- `GET /api/consultation/couches/{famille}`
- `GET /api/consultation/emprise-initiale`
- `GET /api/consultation/prestations/{id}/photos/{numero}`
- `GET /api/consultation/recherche`
- `GET /api/consultation/{famille}/{id}`
- `GET /api/consultation/{famille}/{id}/descendants`
- `GET /api/consultation/{famille}/{id}/emprise`
- `GET /api/consultation/{famille}/{id}/relations`
