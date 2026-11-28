# GEMAPI-INIT-07B — Consultation métier de Carte

La Carte Leaflet de gemapi.dev consulte le modèle v0.7.0 avec le compte PostgreSQL de la session. Le point de départ est `972bd0e` sur `development`. Le fichier non suivi `GEMAPI-ROADMAP.md` à la racine préexistait. Les sources et le modèle de cette révision ont servi à l’implémentation. Les dépôts frères sont restés en lecture seule, digues-app à `ebd35689` et gemapi-app-sirs à `90bf369`. Le périmètre comprend **16 couches, 21 familles consultables, 28 GET historiques adaptés et 9 nouveaux chemins GET**. Les 116 autres couples historiques conservent leur refus, y compris après connexion. La validation humaine porte sur Carte.

## Transformation de l’existant

| Composant repris | Raccordement réalisé |
| --- | --- |
| Shell Carte, en-tête, commutateur Carte/Base, Leaflet et ordre des plans | Conserver les commandes publiques du shell. Après admission, afficher Légende, Patrimoine et les entrées historiques Territoire et Catalogue des désordres du menu Outils. Les limites et surfaces passent derrière les lignes, les points et la sélection. Le GPS conserve son plan supérieur. |
| `map-layer-controls.js`, `disorder-urgency-style.js`, légende et préférences | Conserver cases, dépliants, formes et couleurs héritées applicables. Ajouter les familles v0.7.0 et mémoriser uniquement les visibilités sous une clé pseudonyme par origine et compte. La photographie, le résultat de recherche et la géométrie restent en mémoire. |
| `heritage-panel.js`, arbre, sélection des tronçons et zoom | Conserver les UUID, l’état des branches et la sélection croisée. Systèmes → digues → tronçons et repères. Les AH présentent ouvrages, zones et sections. Les cours d’eau donnent accès aux repères et sections. Les sites donnent accès à végétation, mobilier et cheminements. Les relations transversales restent navigables depuis les fiches. |
| Territoire administratif et recherche | Le dialogue de sélection consulte les communes livrées. Recherche littérale par nom ou INSEE, pages de 100 communes et choix multiple. L’intersection SQL utilise EXISTS. Le catalogue des désordres ouvre la recherche filtrée. Les résultats généraux couvrent aussi les objets sans géométrie. |
| `entity-form-view.js`, panneau latéral et visionneuse | Descripteurs de lecture issus d’une projection fermée avec sections, classification, audit, géométrie et objets liés. Ouvrir un autre objet garde le parcours dans Carte. La galerie sert les photos d’observation et les deux emplacements facultatifs de prestation. Fermeture, pagination et navigation de la visionneuse utilisent les composants existants. |
| `inter-page-bus.js`, identité du shell et Service Worker | Canal privé à l’identité de session, annonce de la sélection depuis Carte et demande de localisation depuis l’onglet Base. Une nouvelle identité invalide les requêtes, ferme les panneaux privés, détruit les URL de photos et vide les résultats. Le Service Worker laisse passer les GET API sur le réseau. |
| Outils techniques et formulaires différés | Fonds, sélecteur, GPS, renderer, LiDAR, météo, hydrométrie, impression et composants de préparation hors ligne conservent leurs sources. Les commandes de mutation restent indisponibles. Les réseaux techniques, tronçons de lit et éléments morphologiques sortent de la légende, de l’arbre et du catalogue actifs. |

Le contrôleur historique `map.js` démarre ensemble les mutations, les anciens services métier et la projection hors ligne. Le shell monobase qualifié l’avait déjà écarté du démarrage. `map-consultation.js` relie les contrôleurs existants à la session INIT-06B et aux lectures v0.7.0. `map_reads.py` porte les projections, `map_routes.py` le transport HTTP. La sélection prive le navigateur de toute possibilité de fournir une table, un schéma ou une expression SQL.

## Couches et conventions vérifiées

| Groupe | Visibles à la première ouverture | À la demande |
| --- | --- | --- |
| Réseau hydrographique | Cours d’eau | |
| Systèmes d’endiguement | Tronçons | Repères de digues |
| Aménagements hydrauliques | Ouvrages d’aménagement, zones de stockage | Sections référencées |
| Milieux terrestres | Sites terrestres | Végétation, mobilier, cheminements |
| Ouvrages et équipements | | Ouvrages hydrauliques, ouvrages particuliers, équipements de mesure |
| Suivi | | Prestations, désordres |
| Territoire | | Communes |

Le système et la digue utilisent les géométries réelles des tronçons et des repères. L’AH utilise les ouvrages, zones et sections. Aucune géométrie de regroupement n’est écrite. Dans la démonstration, deux systèmes regroupent respectivement deux digues et une digue. Les sept tronçons et trois repères gardent leurs identités distinctes.

Dans le jeu reconstruit, les collections renvoient 58 cours d’eau, 13 ouvrages d’aménagement, 10 zones de stockage, une section référencée, 12 sites, 19 végétations, 4 mobiliers et 2 cheminements. Les trois familles ouvrages hydrauliques, ouvrages particuliers et équipements de mesure comportent chacune une géométrie dans cette démonstration.

Les **100 prestations** comprennent **88 géométries propres et 12 de rattachement**. La géométrie et l’origine sortent de `prestations_carte`. Quantité, unité et mesures spatiales apparaissent séparément. L’inspection des catégories du projet livré `demo/prestations_demo.qgz` retrouve le rouge `#ff0000` dans les douze symboles, pour quatre statuts et trois formes. Les points, lignes et surfaces ont leurs propres commandes de visibilité. Le statut textuel est disponible dans la fiche.

Les deux désordres fictifs, tous deux sans géométrie, restent accessibles par recherche et relation. Le cadrage explicite d’un rattachement conserve l’identité du désordre. Le témoin complémentaire utilise une géométrie réelle et une date de fin dans une base jetable. Date de l’observation puis UUID décroissants déterminent l’urgence récente. La légende distingue Faible, Intermédiaire, Élevée, Indéfini, une observation sans urgence renseignée et l’absence d’observation. Le filtre d’archives étend les résultats aux désordres ayant une date de fin.

Les quatre observations et les trois fiches photo conservent leur parent. L’observation de routine reprend la géométrie de l’équipement observé. Les observations des deux désordres sans géométrie et leurs photos restent sans point cartographique. Les deux images fournies s’ouvrent. La troisième fiche, « Fichier attendu non fourni », reçoit le 404 prévu sur son contenu.

## Accès et exploitation

Le registre fermé des noms de familles est servi derrière la même admission que les données. Le backend exécute les SELECT dans la transaction READ ONLY de la connexion individuelle. Le pilote termine cette transaction avant l’envoi de la réponse HTTP. Les profils Consultation, Prestations et Patrimoine passent les mêmes contrôles de lecture. Une révocation du SELECT d’une table du contrat fait échouer l’admission suivante et invalide la session conformément à INIT-06B.

Les clients envoient le contexte courant, ne stockent aucune réponse métier et rejettent un résultat devenu obsolète. Chaque onglet sérialise ses lectures pour la connexion unique. Il interrompt les requêtes hors contexte et limite les nouvelles tentatives à deux en cas de contention. Les tests ont initialement révélé une saturation lors du chargement simultané des couches avec deux onglets. La file de lectures, l’insertion des interactions entre deux couches et le renouvellement du diagnostic de session ont permis de rejouer ce parcours sans changer les plafonds PostgreSQL.

Pour servir les photographies, configurer `MEDIA_BACKEND=filesystem` et monter le répertoire de médias de l’instance sous `MEDIA_ROOT`. Les fichiers de démonstration sont dans `demo/photos/`. Le client reçoit l’image après contrôle du droit de lecture, sans clé de stockage. Les médias doivent être montés explicitement pour un essai en conteneur. Les sources SQL, paramètres, formats, limites et réponses d’erreur sont décrits dans le [contrat des lectures](../docs/GEMAPI-READ-CONTRACTS-PROPOSAL.md).

## Qualification

| Essais | Résultats observés |
| --- | --- |
| Python, HTTP, PostgreSQL/PostGIS, sessions, shell et catalogues | **60 réussis et 267 sous-cas réussis**. PostgreSQL 16 temporaire sur socket Unix avec SCRAM, PostGIS dans `extensions` et modèle dans `Carte d'essai`. Recherche, détail et relations pour 21 familles sous chaque profil. 16 collections, 116 refus même connecté, fausse identité, révocation, curseurs, emprise, intersections et dédoublonnage, photos et archives. Un avertissement de dépréciation du TestClient. |
| Témoins techniques Python supplémentaires | **85 réussis, 19 sous-cas réussis et 3 échecs historiques** sur la légende, Patrimoine, LiDAR, météo et hydrométrie. Les trois échecs ont été rejoués séparément avec les sources de `972bd0e` et y échouent pour les mêmes raisons. |
| JavaScript | **9 fichiers de témoins réussis** sur le contexte, l’ordre des plans, le LiDAR, les fonds, le téléchargement hors ligne et les tuiles d’impression. **2 assertions de scénario Node** sur les états d’urgence et la couleur des prestations. |
| Chromium | **12 parcours réussis**, dont quatre parcours métier et huit témoins du shell. Bureau et écran 390 × 844, connexion réelle, états initiaux, activation, préférences, Patrimoine, communication inter-onglets, repères, sites, AH, territorialité, recherche, archives, galerie, changement d’utilisateur et déconnexion. Les témoins de shell incluent GPS simulé, branding, ouverture hors ligne et refus de lecture privée. |

La constitution locale du wheel a réussi. L’archive contient les deux modules de lecture du backend, le contrôleur JavaScript et le document Carte. La dernière recette Chromium complète a passé les douze parcours en 2 min 30 s. Les captures attendent le dessin des cinq couches initiales et, pour le système, la présence du trait de surbrillance. Le passage ciblé supplémentaire a vérifié la sélection de désordres avec doublon et UUID absent.

Les deux anciens tests de création attendent dans le HTML statique `class="disorder-form entity-editor-form"` et « LineString obligatoire ». Les formulaires avancés sont composés en JavaScript. Le troisième test cherche `fetch_hydrometric_sites` sur le module d’entrée historique, alors que la route hydrométrique patrimoniale reste fermée sur ce shell. Les trois tests sont conservés sous leurs noms historiques, `test_entity_forms_share_presentation_without_merging_panel_types`, `test_troncon_and_disorder_creation_explain_and_enforce_geometry` et `test_neutral_endpoint_is_the_canonical_route`. Les témoins HTTP de sécurité qui avaient figé 403 pour toute lecture vérifient désormais 401 sans session pour les GET ouverts et 403 pour les chemins fermés.

### Temps de réponse

Mesures locales via HTTP in-process (TestClient), avec connexion PostgreSQL individuelle réelle, dans `test_mesures_demo_et_volume`. Sept appels consécutifs par opération, temps muraux, admission et sérialisation comprises.

| Lecture | Médiane | Maximum observé |
| --- | ---: | ---: |
| Les 100 prestations avec géométries | 127,0 ms | 220,1 ms |
| Arbre complet | 77,7 ms | 111,5 ms |
| Recherche inter-familles « site » | 59,0 ms | 80,0 ms |

Avec **4 012 sites**, deux pages successives de 500 géométries ont pris **551,8 ms** au total et n’ont partagé aucun UUID. Le serveur filtre les géométries par emprise en 3950 et les rend en 4326. Les lectures n’ajoutent aucune requête par objet. La carte demande un zoom si une couche dépasse les 2 000 entités affichables. Le test mesure le fonctionnement local sur ce volume, pas le débit disponible sur le réseau de la collectivité.

### Captures

Les appels sortants ont été bloqués pendant la recette. Le fond gris montre les vecteurs réellement servis par PostGIS sur le fond Leaflet sans tuile fournisseur.

- [Vue initiale et couches visibles](captures/INIT-07B/carte-initiale.png)
- [Prestations et détail des urgences](captures/INIT-07B/legende-prestations.png)
- [Système sélectionné, descendants et fiche](captures/INIT-07B/patrimoine-systeme.png)
- [Légende sur écran étroit](captures/INIT-07B/carte-mobile.png)

### Reproduction

Depuis le clone avec les dépendances Python de la webapp, PostgreSQL/PostGIS et les outils de reconstruction de la démo, la suite suivante crée son propre cluster et le détruit en sortie.

```sh
PYTHONPATH=webapp/backend:. python -m pytest -q -s tests/model/test_map_consultation.py
node tests/map-consultation-style.test.cjs
```

Pour Chromium, démarrer le serveur de qualification sur boucle locale avec le modèle et les médias fictifs, des comptes SCRAM éphémères lecteur, prestataire et gestion relevant des trois profils, et une origine AUTH_ORIGIN correspondant exactement à l’URL testée. Renseigner `GEMAPI_E2E_URL` et `GEMAPI_TEST_PASSWORD` dans l’environnement privé du processus. Le chemin facultatif `GEMAPI_MAP_CAPTURES` active les captures.

```sh
npx playwright test gemapi-carte.spec.js gemapi-shell.spec.js --workers=1
```

## Réserves et transmission

La recherche des familles et la photographie sont qualifiées en ligne. Le shell PWA peut s’ouvrir hors connexion. Les parcours métier PWA, les brouillons terrain, la capture de photos et le rejeu restent à INIT-09. INIT-07C reprendra les contrats pour les tableaux, la conservation du contexte et la navigation complète de Base. INIT-08 reprendra les descripteurs de création, d’édition, de géométrie et de mutation avec ses propres contrôles. La lecture ne confère aucun droit applicatif d’écriture.

### Retours de validation visuelle

La commande de recherche occupe l’emplacement immédiatement à gauche du commutateur de vues dans l’en-tête de Carte. Le panneau s’ouvre à la demande et laisse place à la fiche quand un résultat est sélectionné. L’arbre Patrimoine conserve son rôle de navigation.

La légende regroupe végétation, mobilier et cheminements sous « Éléments patrimoniaux ». Le DDL v0.7.0 impose exactement une des cinq références pour ces trois familles. Quinze objets synthétiques, créés dans le cluster de test, qualifient l’inclusion dans la couche, la projection du parent et le classement de la réponse d’arbre sous le parent effectif. Six insertions supplémentaires vérifient le refus de zéro ou deux parents. La proposition de Base adopte le même groupe et prévoit l’affichage du rattachement effectif. [Organisation proposée pour Base](../docs/GEMAPI-BASE-PROPOSAL.md)

La suite intégrée Carte a réussi ses huit tests et 81 sous-cas. Firefox sur bureau et Chromium en mode PWA émulé ont confirmé le focus à l’ouverture, la fermeture par Échap, la sélection d’un résultat, l’accès au parent dans la fiche et le regroupement de la légende sur la démonstration locale.

Le rendu de tuiles IGN en direct, le réseau institutionnel, le fonctionnement matériel du GPS, les flux météo/hydrométriques externes, l’impression complète de la nouvelle composition et les masques LiDAR tributaires du patrimoine n’ont pas été qualifiés dans cette recette. Leurs composants existants sont conservés. L’ouverture des routes techniques qui dépendent des anciennes tables/cache nécessite son propre raccordement.

## Révisions locales

- `645f983` ajoute les lectures SQL/HTTP et les tests sur base jetable.
- `555c37b` raccorde les contrôleurs de Carte et les parcours Chromium.
- Le commit de bilan « INIT-07B : consigner la recette, les captures et la frontière des routes » réunit le présent rapport, les contrats actualisés et le dernier témoin de sélection par lot.

Le fichier non suivi de la racine est préservé. Les deux dépôts sources gardent leur état initial. Le prochain chantier attend la validation humaine.

## Inventaire des routes

Les neuf nouveaux gabarits sont des GET privés. La liste suivante est issue du registre des routes montées. Pour les collections et fiches paramétrées, seuls les éléments du catalogue correspondant sont acceptés.

- `GET /api/consultation/catalogue-carte`
- `GET /api/consultation/couches/{famille}`
- `GET /api/consultation/emprise-initiale`
- `GET /api/consultation/prestations/{id}/photos/{numero}`
- `GET /api/consultation/recherche`
- `GET /api/consultation/{famille}/{id}`
- `GET /api/consultation/{famille}/{id}/descendants`
- `GET /api/consultation/{famille}/{id}/emprise`
- `GET /api/consultation/{famille}/{id}/relations`

| Chemin historique | Méthodes ouvertes | Méthodes fermées |
| --- | --- | --- |
| `/api/admin/basemap-caches` | — | GET |
| `/api/admin/diagnostics` | — | GET |
| `/api/ai/chat` | — | POST |
| `/api/amenagements-hydrauliques` | — | GET, POST |
| `/api/amenagements-hydrauliques/relations/options` | — | GET |
| `/api/amenagements-hydrauliques/{amenagement_id}/desordres/catalogue` | — | GET |
| `/api/amenagements-hydrauliques/{amenagement_id}/desordres/catalogue/pdf` | — | GET |
| `/api/amenagements-hydrauliques/{identifier}` | GET | PUT |
| `/api/amenagements-hydrauliques/{identifier}/observations` | — | GET |
| `/api/base-summary` | — | GET |
| `/api/cheminements` | GET | POST |
| `/api/cheminements/{identifier}` | GET | PUT |
| `/api/cheminements/{identifier}/observations` | — | GET |
| `/api/coordinates/transform` | — | GET |
| `/api/data/desordres` | — | GET |
| `/api/data/desordres/query` | — | POST |
| `/api/data/export-csv` | — | POST |
| `/api/data/export-gpkg` | — | POST |
| `/api/data/view-catalog` | — | GET |
| `/api/data/view-query` | — | POST |
| `/api/desordres` | GET | POST |
| `/api/desordres/search` | GET | — |
| `/api/desordres/selection` | GET | — |
| `/api/desordres/{desordre_id}` | GET | PUT |
| `/api/desordres/{desordre_id}/endpoints` | — | PUT |
| `/api/desordres/{desordre_id}/geometry` | — | PUT |
| `/api/desordres/{desordre_id}/objets-associes` | — | GET |
| `/api/desordres/{desordre_id}/observations` | — | GET |
| `/api/desordres/{desordre_id}/pdf` | — | GET |
| `/api/desordres/{desordre_id}/reperage` | — | PUT |
| `/api/digues` | — | POST |
| `/api/digues/{digue_id}` | GET | PUT |
| `/api/digues/{digue_id}/desordres/catalogue` | — | GET |
| `/api/digues/{digue_id}/desordres/catalogue/pdf` | — | GET |
| `/api/elements-morphologiques-lit` | — | GET, POST |
| `/api/elements-morphologiques-lit/{element_id}` | — | GET, PUT |
| `/api/equipements-mesure` | GET | POST |
| `/api/equipements-mesure/{identifier}` | GET | PUT |
| `/api/equipements-mesure/{identifier}/observations` | — | GET |
| `/api/geometry-capabilities/{resource}` | — | GET |
| `/api/help/documents` | — | GET |
| `/api/help/documents/{document_id}` | — | GET |
| `/api/hydrometrie/sites` | — | GET |
| `/api/lidar/blocks/v1/plan` | — | POST |
| `/api/lidar/blocks/v1/read` | — | POST |
| `/api/lidar/masks/v1` | — | POST |
| `/api/lidar/policy` | — | GET |
| `/api/meteo/precipitations` | — | GET |
| `/api/meteo/precipitations/echances` | — | GET |
| `/api/mobilier` | GET | POST |
| `/api/mobilier/{mobilier_id}` | GET | PUT |
| `/api/mobilier/{mobilier_id}/observations` | — | GET |
| `/api/observations` | — | POST |
| `/api/observations/{observation_id}` | GET | PUT |
| `/api/offline-scope` | — | GET |
| `/api/offline-scope/pinned/{resource}/{identifier}` | — | GET |
| `/api/ouvrages-particuliers` | GET | POST |
| `/api/ouvrages-particuliers/{identifier}` | GET | PUT |
| `/api/ouvrages-particuliers/{identifier}/observations` | — | GET |
| `/api/patrimoine/geometries/v1` | — | GET |
| `/api/photo-uploads/{photo_id}/{sha256}` | — | GET, PUT |
| `/api/photos` | — | POST |
| `/api/photos/{photo_id}` | GET | PUT |
| `/api/photos/{photo_id}/content` | GET | — |
| `/api/photos/{photo_id}/localisation` | — | PUT |
| `/api/photos/{photo_id}/localisation-options` | — | GET |
| `/api/prestations` | GET | POST |
| `/api/prestations/relations/options` | — | GET |
| `/api/prestations/{identifier}` | GET | PUT |
| `/api/prestations/{identifier}/observations` | — | GET |
| `/api/referentiels/categories-desordre` | — | GET |
| `/api/referentiels/types-desordre` | — | GET |
| `/api/referentiels/{catalog}` | — | GET |
| `/api/reseaux-techniques` | — | GET, POST |
| `/api/reseaux-techniques/{identifier}` | — | GET, PUT |
| `/api/reseaux-techniques/{identifier}/observations` | — | GET |
| `/api/resource-events` | — | GET |
| `/api/resource-events/head` | — | GET |
| `/api/resource-events/stream` | — | GET |
| `/api/sql/presets` | — | GET |
| `/api/sql/query` | — | POST |
| `/api/systemes-endiguement` | GET | POST |
| `/api/systemes-endiguement/{systeme_id}` | GET | PUT |
| `/api/systemes-endiguement/{systeme_id}/desordres/catalogue` | — | GET |
| `/api/systemes-endiguement/{systeme_id}/desordres/catalogue/pdf` | — | GET |
| `/api/territoire-administratif` | GET | — |
| `/api/territoire-administratif/import` | — | POST |
| `/api/troncons` | GET | POST |
| `/api/troncons-lit` | — | GET, POST |
| `/api/troncons-lit/options` | — | GET |
| `/api/troncons-lit/{troncon_lit_id}` | — | GET, PUT |
| `/api/troncons-lit/{troncon_lit_id}/caracteristiques/{famille}` | — | POST |
| `/api/troncons-lit/{troncon_lit_id}/caracteristiques/{famille}/{component_id}` | — | PUT |
| `/api/troncons/options` | — | GET |
| `/api/troncons/{troncon_id}` | GET | PUT |
| `/api/troncons/{troncon_id}/desordres/catalogue` | — | GET |
| `/api/troncons/{troncon_id}/desordres/catalogue/pdf` | — | GET |
| `/api/troncons/{troncon_id}/geometrie-bornage` | — | GET |
| `/api/troncons/{troncon_id}/observations` | — | GET |
| `/api/troncons/{troncon_id}/position-reperage` | — | GET |
| `/api/troncons/{troncon_id}/reperage` | — | GET, PUT |
| `/api/troncons/{troncon_id}/reperage-options` | — | GET |
| `/api/troncons/{troncon_id}/reperage/calcul` | — | POST |
| `/api/vegetation` | GET | POST |
| `/api/vegetation/relations/options` | — | GET |
| `/api/vegetation/{identifier}` | GET | PUT |
| `/api/vegetation/{identifier}/observations` | — | GET |
| `/api/zones-stockage` | GET | POST |
| `/api/zones-stockage/relations/options` | — | GET |
| `/api/zones-stockage/{identifier}` | GET | PUT |
| `/api/zones-stockage/{identifier}/observations` | — | GET |
