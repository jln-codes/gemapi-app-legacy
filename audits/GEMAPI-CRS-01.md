# GEMAPI-CRS-01 — Projections du schéma patrimonial

Branche d’intégration proposée `gemapi-crs-01`, issue de `development` à `e30191e0be6a33d8e9e96991af70f6bc755fb012` (point commun avec `origin/development` au démarrage). Le worktree dédié est `/tmp/gemapi-crs-01`. La qualification utilise des données synthétiques et des copies jetables de la démonstration fictive. Elle ne lit pas le fichier de configuration de la démonstration en service.

## Installation et autorité du CRS

Une installation neuve sans option crée le schéma en RGF93 v1 / Lambert-93. Pour une conique conforme, l’installateur accepte un code de 3942 à 3950, sous forme numérique ou avec le préfixe EPSG. L’importeur de la démonstration demande explicitement 3950. L’installation reste transactionnelle et exige un schéma vide. Le choix de projection n’intervient dans aucune commande de démarrage HTTP.

```sh
python3 model/install.py install --database territoire --schema "Patrimoine SIG" --srid 3946
```

Les modificateurs de type géométrique de PostgreSQL constituent l’autorité persistante. La détection parcourt les colonnes PostGIS des tables et les colonnes géométriques typées des vues du schéma désigné. Elle exige une seule valeur parmi les dix EPSG admis. Les vues dont le type de sortie générique dépend de la géométrie source n’introduisent pas de deuxième projection. Cette lecture fonctionne sur des tables vides et sur les anciennes installations CC50. Aucun ajout de table, colonne, fonction SQL de configuration, privilège ou index technique n’est soumis à validation.

Le DDL donneur v0.7.0 est identifié par SHA-256 dans `model/install.py`. Ses vingt occurrences numériques de 3950 comprennent dix-sept colonnes typées, le CHECK de géométrie des prestations, le cast de la vue cartographique et le prédicat de qualification du cours d’eau support. La spécialisation précède le rendu des noms de schéma, y compris dans les corps de fonctions. Les longueurs, surfaces, fractions et segments de référence utilisent ensuite les géométries natives en mètres. L’empreinte applicative normalise le SRID du typmod pour la comparaison avec la structure v0.7.0. Le contrôle indépendant d’unicité et d’appartenance au catalogue continue de vérifier les valeurs réelles.

Les tables, cardinalités, référentiels et ACL sont ceux du modèle v0.7.0. Le Mermaid et le PDF versionnés restent les témoins de la livraison CC50. La procédure de documentation lit les types de l’installation choisie. [Installation](../model/README.md)

## Provenance et périmètre des adaptations

| Source examinée en lecture seule | Reprise ou adaptation |
|---|---|
| digues-app, `development` propre à `ebd35689262168a5f353ec7916176797e694b27f`. Référence validée INIT-00 `eecec0a44f25a908484b76f838a7e2be0c8cfee5`. | Les révisions donnent le même contenu pour `digues_app/crs.py`, les définitions de dessin, `local-projection.js`, les 30 contrôles `tests/fixtures/metropolitan-crs-controls.json` et leur test JavaScript. Le catalogue, la fixture et ce test sont déjà présents à l’identique dans le commit commun GEMAPI. Les composants JS conservés y étaient déjà adaptés au clone. |
| digues-app, tests `test_business_crs_postgres.py`, `metropolitan-crs-live.spec.js` et `multi-crs-qualification-live.spec.js` | Le banc GEMAPI reprend les axes du donneur, les deux sens de transformation, les contrôles analytiques hors méridien et le replay sur appareil. Chaque processus HTTP utilise une seule destination. Aucune sélection de base, migration ni opération de provisionnement web. |
| gemapi-app-sirs, worktree propre `gemapi-app-sirs` à `90bf36947be15f834905f20f73148adc9c45d197` | Adaptation dans le clone de la livraison SQL, du plugin et du générateur XML/ZIP `plugin/tools/projet_qgis.py`, depuis la version intégrant MODEL-07. Les licences et attributions du socle web et du plugin sont conservées. |

Les filtres de Carte transforment la fenêtre WGS84 vers le CRS installé. Le calcul de l’emprise initiale restitue au rectangle agrégé son SRID avant le retour en WGS84. Le backend convertit les géométries GeoJSON à l’écriture et associe le SRID détecté aux octets natifs du GeoPackage. Les parcours actifs de dessin et GPS échangent des longitudes et latitudes. Le rendu Leaflet / MapLibre et les échanges avec les fournisseurs conservent leurs conventions. Le bloc WMS LiDAR IGN reste explicitement en Lambert-93.

Le dossier terrain porte le SRID du schéma. La comparaison locale précède toute revendication d’intention ou ouverture de média à envoyer. Le serveur vérifie dans la transaction de replay une empreinte qui distingue deux CRS pour une même identité PostgreSQL et une même génération. Le calcul historique de CC50 est conservé pour les dossiers existants. Un refus de compatibilité préserve le dossier sur l’appareil.

Le projet généré avec `--generer --service` lit le schéma installé via le service libpq. Le QGZ transporte le nom du service, les définitions de CRS QGIS, les sources des couches et widgets, les emprises reprojetées, les styles et les relations. La génération spécialisée aligne également la métadonnée de `digues_carte`, qui mentionne EPSG:9850 dans le modèle de projet CC50. Le plugin utilise le CRS métier pour le dessin, les lectures de proximité et les prévisualisations hydrographiques. La saisie garde le SRID de capture jusqu’à l’écriture EWKT. Les rapports demandent au serveur les WKT dans leur projection cartographique commune EPSG:2154. [Commande et portée du générateur](../plugin/README.md)

Les occurrences restantes dans le SQL de référence et la démonstration correspondent à la livraison CC50. Les archives, fixtures et tests historiques documentent leur propre environnement. Les modules hérités `digues_app/qgis_project.py` et `digues_app/target/{desordre_reperage,reperage}.py` décrivent le pilote et les anciennes relations Digues App. Ils ne constituent des points d’entrée ni pour l’installation GEMAPI, ni pour les routes ouvertes, ni pour le projet QGIS distribué.

## Qualification

La matrice utilise PostgreSQL 16.15, PostGIS 3.4.2, Chromium Playwright et QGIS 3.44.15. Les dix spécialisations du DDL ne diffèrent que par les vingt valeurs de SRID. Un nom de schéma contenant 3950 est conservé. L’installateur refuse notamment 3941, 3951, 4326 et 3857. Chaque code EPSG dispose d’une base neuve. Les tests web utilisent un schéma nommé `Secteur d'essai`, qui exerce aussi l’échappement du nom. PostGIS est installé dans `extensions`. La recette QGIS ajoute le schéma `gemapi` dans la même base. Le compte SQL individuel et les groupes du modèle déterminent les droits. Les tests Docker du plugin ont utilisé l’image `postgis/postgis:16-3.4` d’empreinte `sha256:44126d872ac91993766c341e369c539e8196614321765d36a6f1bab0419a5fa5` dans des conteneurs à noms et ports distincts du service de démonstration.

| Contrôle | Résultat |
|---|---|
| Géodésie indépendante | Les 30 points de référence EPSG 9802 sur GRS80 sont calculés sans PROJ, GDAL ou proj4. Les coordonnées projetées par PostgreSQL et JavaScript respectent le seuil de 1 mm. La transformation inverse des coordonnées de référence respecte 10⁻⁸ degré. Ces seuils qualifient les calculs numériques. La transformation de datum de la fixture est donnée pour une précision de 1 m. |
| SQL, API et GeoPackage | Dix projections vérifiées. Trois points par CRS transitent par une création HTTP, une lecture GeoJSON filtrée et un export GeoPackage relu avec OGR. Vérification du SRID, des coordonnées natives, du refus de l’écriture par le lecteur, des types simples et multiples, d’une section hydrographique de 400 m et d’une surface de 12 m². Un typmod contradictoire et une géométrie au mauvais SRID sont refusés. |
| Dossier terrain | Les tests JavaScript couvrent les 90 couples orientés de CRS différents, vérifient l’état de la file, du brouillon et de la référence photographique après refus, et rouvrent un dossier CC50 antérieur. Sur chacune des dix bases, le serveur refuse le replay incompatible avec HTTP 409 et accepte celui préparé pour le schéma. |
| Chromium sur les dix bases | Les 20 parcours ont réussi, deux par projection. Carte crée un point par GPS simulé et dessine une surface. Terrain prépare un dossier, saisit une position hors ligne, change de compte puis retrouve le compte d’origine pour le replay. En CC46, le scénario Terrain a été relancé après dépassement de l’attente de visibilité du menu à la connexion. Les mêmes assertions et délais ont été conservés. |
| Modèle et API de référence | 30 tests PostgreSQL avec PostGIS dans deux schémas d’extension. 25 tests de consultation, d’édition et de terrain avec 222 sous-tests sur la démonstration fictive CC50. Les 16 tests d’export et leurs 7 sous-tests couvrent aussi le client GeoPackage, le téléchargement et les vues de plus de 2 000 lignes. |
| Chromium sur la démonstration fictive CC50 | Les 25 scénarios distincts de Carte, Base, shell, édition et terrain ont réussi avec leurs délais d’origine. L’exécution groupée en a validé 21. La synthèse de Base a réussi seule. Pour les trois autres (GPS terrain, conservation d’un original photographique et synchronisation à deux onglets), une première relance a encore rencontré deux délais de visibilité et une contention de session HTTP 503. Le passage final sur une base jetable après `ANALYZE`, avec un seul navigateur de recette, a validé les trois ensemble. |
| QGIS et webapp sur le même schéma | Les dix projets générés s’ouvrent dans QGIS 3.44. Les 33 couches PostgreSQL sont valides, les couches spatiales et leurs métadonnées portent le CRS du projet, les relations sont valides. Pour chaque CRS, QGIS lit le cours d’eau créé par la webapp sous le compte Patrimoine et contrôle la position du rapport en Lambert-93. Dans l’autre sens, le plugin crée une prestation depuis un point de contrôle sous le compte Prestations. La webapp relit la géométrie en WGS84 sous le compte Consultation. Les deux auteurs sont vérifiés dans PostgreSQL. |
| Plugin et projet CC50 | Génération reproductible du projet de référence, contrôles Qt de saisie et de géométrie, huit tests de cartes de rapport, création et modification sous Docker, concurrence, rollback et filtre patrimonial. Le test spatial retrouve cinq index GiST et vérifie les objets proposés dans le formulaire. L’archive du plugin 0.8.7 passe son contrôle d’intégrité. |
| Services externes | Le test WMS LiDAR conserve EPSG:2154 dans la requête fournisseur. Onze tests locaux de précipitations, de territoire Vigicrues et de parcours hydrographique ont réussi avec des réponses simulées. |

Le témoin hérité `webapp/tests/test_readonly_sql.py` importe encore `PostgreSQLReadonlyConfig` de l’historique Digues App. Sa collecte échoue sur le clone monobase. La vérification du CRS et des droits utilise ici les connexions PostgreSQL individuelles et les routes actives du clone.

Les essais aller-retour traversent les formats, les couches et le stockage. L’exactitude de projection est contrôlée séparément avec les valeurs indépendantes de la fixture. Les tests navigateur utilisent le GPS simulé et la coupure réseau de Chromium. La disponibilité des fournisseurs, le GPS physique et un serveur PostgreSQL distant restent à qualifier dans leurs recettes respectives.

## Reproduction

Avec les dépendances du dépôt, PostgreSQL 16 et PostGIS, les bindings GDAL compatibles avec le NumPy du Python de qualification, PyQGIS dans `/usr/bin/python3` et Chromium Playwright installé, exécuter depuis le clone. Le compte système doit pouvoir créer son propre cluster PostgreSQL. Les sockets et ports HTTP proviennent du banc de recette.

```sh
PYTHONPATH="$PWD:$PWD/webapp/backend" python tests/model/qualify_crs.py --browser --qgis
node --test webapp/tests/test_metropolitan_projection.js webapp/tests/test_field_crs.js
PYTHONPATH="$PWD:$PWD/webapp/backend" /usr/bin/python3 tests/model/test_sirs_postgis.py
PYTHONPATH="$PWD:$PWD/webapp/backend" python -m pytest -q tests/model/test_{map_consultation,base_consultation,editing,field_scope}.py
PYTHONPATH="$PWD:$PWD/webapp/backend" python tests/model/qualify_base_browser.py gemapi-base.spec.js gemapi-carte.spec.js gemapi-shell.spec.js gemapi-editing.spec.js gemapi-field.spec.js
```

## Intégration

Les commits `b63f0ac` (installation, API et terrain) et `a346efe` (QGIS) partagent le même modèle installé. Les témoins des dix projections se trouvent dans `2a665a0` et ceux du contrat des exports dans `156ba3a`. Le chantier conserve le QGZ de référence et les données de démonstration en CC50. QGIS-02 porte toujours la généralisation des noms de schéma dans le plugin. La recette vérifie un schéma personnalisé pour SQL et la webapp et le schéma `gemapi` pour le projet installé. La procédure avec service reprend le cadrage géographique du projet de référence en le reprojetant. Le cadrage d’un autre territoire relève de la configuration de son projet.

Pour la mise à jour commune de `docs/GEMAPI-TERRAIN.md`, déjà modifié par UI-01, le texte à intégrer au paragraphe *Synchroniser* est le suivant. « Le dossier enregistre aussi le SRID métier du schéma préparé. La synchronisation exige le même CRS. Un dossier antérieur à CRS-01 est reconnu en CC50. En cas de refus, les intentions, les brouillons et les originaux restent disponibles sur l’appareil. »

Les modifications CRS-01 du frontend se limitent à `field-operations.js`, distinct des fichiers de travail UI-01 relevés au départ. La comparaison avec `development@ae0df48` et les fichiers locaux présents lors du contrôle final ne donne aucun chemin modifié en commun. Les modifications de `compose.yaml` et les documents locaux du worktree principal appartiennent à ce worktree. L’intégration commune sur `development`, la recette sur appareil physique et la décision de publication restent humaines.
