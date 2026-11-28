# INIT-07A — Inventaire différentiel de consultation

**Rectification postérieure au bilan initial `85af474`.** L’absence des systèmes d’endiguement en v0.6.1 est un oubli de conception. Le responsable du projet a écarté les propositions INIT-07A concernant cette famille. Ses composants hérités sont à conserver. INIT-07B et INIT-07C sont suspendus pendant le chantier préalable de réintégration. Toute modification du modèle attend la validation de la nouvelle définition métier. Les mesures ci-dessous décrivent la v0.6.1 effectivement installée.

**Propositions sur les autres familles.** Raccorder les deux interfaces web existantes en changeant leurs racines, projections et liens. Les gestes de sélection, le gestionnaire de couches, les fiches, le constructeur de Vues et les formulaires avancés disposent déjà de composants et de témoins. Les principales lacunes sont les descripteurs web des cours d’eau, sites, ouvrages d’aménagement, sections et ouvrages hydrauliques. Ces cinq familles peuvent employer les composants existants. Les 144 couples méthode/chemin métier restent fermés.

## Sources et méthode

Départ sur `development` à `7f0ba41`, alignée sur la référence locale `origin/development`. Un fichier racine non suivi `GEMAPI-ROADMAP.md` était présent. Le contrat de travail, la feuille de route suivie sous docs/, le contrat AUTH, le bilan d’implémentation INIT-06B et les qualifications INIT-05, INIT-06 et QGIS-01 fixent la frontière de cette étude.

La dérivation web est celle de digues-app à `eecec0a44f25a908484b76f838a7e2be0c8cfee5`. Au relevé, le donneur se trouve sur `development` à `ebd35689262168a5f353ec7916176797e694b27f`, deux commits devant sa référence distante locale. La comparaison des blobs Git des deux révisions de référence confirme que `map.js`, `map-layer-controls.js`, `disorder-urgency-style.js`, `heritage-panel.js`, `base-detail-registry.js`, `entity-form-view.js`, `entity-form-session.js`, `relation-selector.js`, `data-view-builder.js`, `data-view-default.js` et `interface-coordination.js` sont identiques à la révision donneuse validée. L’en-tête a évolué pour le shell monobase.

Le modèle, la démo et le plugin intégrés proviennent de gemapi-app-sirs à `90bf36947be15f834905f20f73148adc9c45d197`, également HEAD du donneur sur `gemapi-app-sirs`. Lecture du SQL, du Mermaid, des 70 pages du PDF de référence, de la matrice SQL et de sa documentation. Le PDF garde les anciens noms de schémas ; le DDL installé et le Mermaid regroupent les objets métier dans un schéma configurable. Les contrats transversaux du PDF p. 6–7 précisent notamment l’archivage du désordre et la localisation de la photographie. Les deux arbres donneurs étaient propres.

| Document à valider | Usage |
| --- | --- |
| [Carte](../docs/GEMAPI-LAYERS-PROPOSAL.md) | Hiérarchie, avant/après de la légende et 16 représentations candidates |
| [Base et formulaires](../docs/GEMAPI-BASE-PROPOSAL.md) | Racines, tableaux, contenu des fiches et devenir des formulaires Carte en INIT-08 |
| [Contrats de lecture](../docs/GEMAPI-READ-CONTRACTS-PROPOSAL.md) | Opérations, paramètres, réponses, erreurs et dépendances de permissions |
| [Inventaire CSV](GEMAPI-INIT-07A-INVENTORY.csv) | Filtrer sur catégorie, entrée ou décision pour retrouver le composant, le témoin et la proposition |

## Parcours de l’interface existante

| Point de départ dans digues-app | Fonction et mécanisme à reprendre | Modification de contenu proposée |
| --- | --- | --- |
| En-tête Carte / Créer | 15 entrées individuelles dans app-header.js ; commande, hôte embarqué et gestes Carte | Conserver les formulaires des familles encore présentes. Conserver l’entrée Système d’endiguement et son formulaire. Les retraits proposés concernent le réseau technique, le tronçon de lit et la morphologie du lit. Compléter les familles v0.6.1 avec les composants partagés en INIT-08. |
| En-tête Carte / Outils, Paramètres | Impression, paquets de fonds, préférences de suivi, consultation locale et catalogue | Préserver les contrôles techniques. Adapter Territoire vers les communes et le catalogue aux vrais rattachements. |
| Patrimoine, Carte ↔ Base | Dépliage, zoom, sélection asynchrone, préférence de synchronisation, bascule, ouverture nouvel onglet et lien profond | Conserver le parcours hérité par système et la sélection de ses descendants. Réexaminer le raccordement de l’arbre après validation du modèle. Garder l’annulation des réponses tardives. |
| Base / Statistiques, Vues | Résumé CRS, constructeur, grille, sélecteurs de colonnes, tris, filtres et exports | Conserver la chaîne de navigation héritée système → digue → tronçon → désordre ainsi que ses filtres. Les racines complémentaires restent proposées. Préserver les champs résultants attendus par les consommateurs du résumé. |
| Fiche desktop, formulaires Carte et panneaux latéraux | Rendu par sections, session d’édition, brouillons, sélecteur de relation, visualisation de géométrie, galerie et retour | Même support pour les nouveaux descripteurs. Retirer les colonnes sans correspondance. Distinguer coordonnées saisies, référence linéaire et géométrie effective. |
| Recherche désordres et résolution des sélections | Libellé de recherche, ordre stable, curseur, résolution groupée et liste d’ID manquants dans queries.py | Remplacer les anciennes jointures sans perdre les identités demandées ni leur ordre. Étendre Vues pour les autres familles. |
| Outils Base et services contextuels | Catalogue/PDF, CSV, GPKG, aide, SQL/IA, synchronisation, météo, hydrométrie, LiDAR | Les mécanismes d’impression, d’export et de contexte restent candidats au réemploi. Les périmètres de rapport, d’édition, de requête libre ou de synchronisation exigent leur recette respective. |

Le relevé fondé sur la v0.6.1 comporte 16 couches, 18 racines de tableau raccordables à cette version et 13 opérations de lecture ou familles de contrats, ainsi que trois restitutions différées. Les 993 entrées du CSV incluent 77 commandes identifiées dans les pages HTML, 281 champs du registre de fiches et 227 contrôles de formulaires Carte, recensés séparément pour conserver leurs contextes. Le manifeste des 144 routes comprend 91 GET, 29 POST et 24 PUT. Chaque couple est rapproché de son module et de sa fonction dans le commit donneur. Les dispositions proposées se répartissent en 14 CONSERVER, 82 ADAPTER, 29 SUPPRIMER et 19 ARBITRER. Le CSV conserve la permission historique quand elle était renseignée.

Les deux pages servies portent le marqueur de shell technique. Les entrées métier recensées existent dans le code hérité et ne constituent pas des commandes de consultation déjà ouvertes dans gemapi-dev. Le CSV distingue les composants conservés, adaptés, à compléter, à créer, proposés au retrait ou soumis à arbitrage. Les suppressions sont des propositions portant sur l’interface future ou son contrat. Aucun fichier de composant n’a été retiré. Les chemins de tests dans l’inventaire distinguent les témoins existants du périmètre effectivement exécuté ci-dessous.

## Inventaire du modèle installé

48 tables, dont 22 métier, 4 associatives et 22 référentielles, 431 colonnes de tables, 109 clés étrangères internes, zéro externe, 298 valeurs de référence et 6 vues. Les quatre associations sont vides dans la démonstration. Les référentiels et associations servent en priorité les libellés, filtres, liens et sélecteurs. Les communes, prestataires, techniciens et repères font partie des 22 tables métier, bien que leur rôle proposé dans l’interface soit auxiliaire. Aucune table technique supplémentaire n’est requise.

| Objet | Nature | Lignes démo | Clé / identité | Fonction ou usages |
| --- | --- | --- | --- | --- |
| ah | métier | 10 | PK (id) | Ouvrages AH, stockages, sections et prestations par prestations__ah |
| ah_ouvrage | métier | 13 | PK (id) | Ouvrage linéaire enfant d’un AH, objets techniques ou terrestres, prestations et suivis directs |
| ah_sections | métier | 1 | PK (id) | Validation, enfants terrestres, désordres, observations et prestations |
| ah_stockage | métier | 10 | PK (id) | Enfant d’AH, ouvrages hydrauliques, enfants terrestres, suivis et prestations |
| cheminements | métier | 2 | PK (id) | Un parent parmi cinq, suivis et prestations directs |
| communes | métier | 100 | PK (id) | Filtre spatial et contours. Aucune appartenance déduite définitivement |
| cours_eau | métier | 58 | PK (id) | Sections et repères de digues, prestations directes |
| desordres | métier | 2 | PK (id) | Zéro ou une cible directe sur neuf, trois associations N:N distinctes, observations |
| digues | métier | 3 | PK (id) | Repères multiples, cours d’eau de chacun, tronçons, prestations et désordres directs |
| digues_reperes | métier | 3 | PK (id) | Sous-fiche de digue. Cours d’eau support et état par digues_carte |
| equipements_mesure | métier | 1 | PK (id) | Tronçon facultatif, désordres N:N, observations directes |
| mobilier | métier | 4 | PK (id) | Un parent parmi cinq, suivis et prestations directs |
| observations | métier | 4 | PK (id) | Un parent sur douze, photos. Accès direct depuis Vues |
| ouvrages_hydrauliques | métier | 1 | PK (id) | Trois cibles possibles, désordres N:N, objets liés, observations |
| ouvrages_particuliers | métier | 1 | PK (id) | Tronçon facultatif, désordres N:N, observations, liens depuis ouvrages hydrauliques |
| photos | métier | 3 | PK (id) | Observation obligatoire. Accès autonome aux métadonnées et au média disponible |
| prestataires | métier | 6 | PK (id) | Option et libellé des prestations |
| prestations | métier | 100 | PK (id) | Une cible sur dix. Quantité déclarée séparée des mesures, deux références photo spécifiques |
| sites_terrestres | métier | 12 | PK (id) | Enfants directs, désordres, observations et prestations par prestations__sites_terrestres |
| techniciens | métier | 4 | PK (id) | Option et libellé des prestations. Login privé hors projection par défaut |
| troncons | métier | 7 | PK (id) | Digue obligatoire, objets rattachés, désordres directs, observations et prestations |
| vegetation | métier | 19 | PK (id) | Un parent parmi cinq, suivis et prestations directs |
| equipements_mesure__desordres | associative | 0 | PK (equipement_mesure_id, desordre_id) | Liaisons explicites desordres, equipements_mesure |
| ouvrages_hydrauliques__desordres | associative | 0 | PK (ouvrage_hydraulique_id, desordre_id) | Liaisons explicites desordres, ouvrages_hydrauliques |
| ouvrages_hydrauliques__objets_lies | associative | 0 | PK (id) | Liaisons explicites troncons, ouvrages_hydrauliques, cheminements, digues, equipements_mesure, ouvrages_particuliers |
| ouvrages_particuliers__desordres | associative | 0 | PK (ouvrage_particulier_id, desordre_id) | Liaisons explicites desordres, ouvrages_particuliers |
| categories_desordre | référentiel | 7 | PK (id) | Libellés / sélection pour desordres, types_desordre |
| cotes | référentiel | 9 | PK (id) | Libellés / sélection pour desordres, equipements_mesure, troncons |
| familles_vegetation | référentiel | 3 | PK (id) | Libellés / sélection pour vegetation |
| fonctions_structure | référentiel | 12 | PK (id) | Libellés / sélection pour troncons |
| materiaux_structure | référentiel | 40 | PK (id) | Libellés / sélection pour troncons |
| natures_structure | référentiel | 22 | PK (id) | Libellés / sélection pour troncons |
| positions | référentiel | 14 | PK (id) | Libellés / sélection pour desordres, equipements_mesure, troncons |
| prestations_categorie | référentiel | 4 | PK (id) | Libellés / sélection pour types_prestations |
| rives | référentiel | 4 | PK (id) | Libellés / sélection pour troncons |
| sources_information | référentiel | 6 | PK (id) | Libellés / sélection pour desordres, equipements_mesure, troncons |
| statuts_prestations | référentiel | 4 | PK (id) | Libellés / sélection pour prestations |
| suites_apporter | référentiel | 8 | PK (id) | Libellés / sélection pour observations |
| types_cheminement | référentiel | 11 | PK (id) | Libellés / sélection pour cheminements |
| types_desordre | référentiel | 74 | PK (id) | Libellés / sélection pour desordres |
| types_equipement_mesure | référentiel | 6 | PK (id) | Libellés / sélection pour equipements_mesure |
| types_mobilier | référentiel | 12 | PK (id) | Libellés / sélection pour mobilier |
| types_ouvrage_hydraulique | référentiel | 21 | PK (id) | Libellés / sélection pour ouvrages_hydrauliques |
| types_ouvrage_particulier | référentiel | 16 | PK (id) | Libellés / sélection pour ouvrages_particuliers |
| types_prestations | référentiel | 9 | PK (id) | Libellés / sélection pour prestations |
| types_troncon | référentiel | 7 | PK (id) | Libellés / sélection pour troncons |
| typologies_troncon | référentiel | 5 | PK (id) | Libellés / sélection pour troncons |
| urgences | référentiel | 4 | PK (id) | Libellés / sélection pour observations |
| ah_sections_carte | vue | 1 | id projeté | Section, référence, qualification du cours d’eau et état |
| digues_carte | vue | 3 | id projeté = repère, digue_id = fiche | Un repère par entité cartographique, fiche par digue_id |
| prestations__ah | vue | 19 | couple projeté id,prestation_id,ah_id | Couples prestation / AH par élément enfant |
| prestations__sites_terrestres | vue | 18 | couple projeté id,prestation_id,site_terrestre_id | Couples prestation / site direct ou via enfant |
| prestations_carte | vue | 100 | id projeté | Géométrie effective et origine des mesures |
| prestations_fiches | vue | 100 | id projeté | Libellés et mesures pour la fiche de prestation |

Le CSV donne pour chaque relation les FK sortantes et entrantes avec leurs colonnes, la PK déclarée ou l’identité de projection, les colonnes typées, la nullabilité, les géométries observées, les droits et l’effectif. Les vues n’ont pas de PK déclarée. Pour les deux vues de liaison, l’unité consultée est le couple de clés. Les quatre tables associatives comportent trois PK composées et une PK UUID. Dans la colonne des droits, S/I/U/D désignent SELECT/INSERT/UPDATE/DELETE observés avec has_table_privilege. Ces observations documentent les profils installés ; elles n’alimentent aucune matrice parallèle.

## Rapprochement par famille

| Fonction web héritée | Source métier et usage QGIS constatés | Devenir recommandé |
| --- | --- | --- |
| Système → digue → tronçons | Aucune table système. QGIS présente digues et digues_carte, avec rive et état ; le projet n’a pas de couche troncons | CONSERVER la racine Systèmes d’endiguement, ses menus, fiches, formulaires, routes et parcours vers digues et tronçons. Leurs sources SQL attendent la définition validée |
| Lit et morphologie, filtres patrimoniaux | cours_eau est une entité à géométrie MultiLineString, rendue par type d’écoulement. Le plugin exploite qualification et direction | Conserver les contrôles de lignes et de sélection ; retirer les anciens types du lit ; ajouter le descripteur Cours d’eau |
| AH / stockage | QGIS présente ah, ah_ouvrage, ah_stockage et ah_sections_carte ; ah_sections sert aussi au projet relationnel | Conserver la branche AH et scinder les entrées de ses enfants. Aucun dessin propre de l’AH |
| Ouvrages particuliers, équipements et sélecteur d’objets liés | Trois familles techniques distinctes dans le SQL. Le QGZ de référence ne les affiche pas en couches autonomes. Les tables N:N sont qualifiées structurellement | Garder fiches de types et liens multiples. Ajouter l’entrée de consultation ouvrages_hydrauliques avec son propre parent obligatoire |
| Végétation, mobilier et cheminements | QGIS utilise neuf représentations géométriques d’enfants de sites et trois catalogues. Les sites portent leur multipolygone. Les cinq parents possibles figurent dans le SQL | Conserver styles et gestes web des enfants, compléter le panneau par les sites et afficher le vrai parent. Aucune famille « zones de sites » additionnelle |
| Prestations | Trois couches QGIS classées par statut sur prestations_carte, fiche à libellés et deux vues de liaison. Le plugin ajoute pour certains rapports un lien spatial à la section | Conserver la fiche et le sélecteur ; dix cibles exclusives et origine des mesures par la vue. Distinguer prestations rattachées et correspondances spatiales |
| Désordres et catalogue | La cible directe est facultative, complétée par trois N:N. La démo compte un désordre actif et un archivé. Le projet cartographique QGIS ne présente aucune couche désordres | Garder fiche, catalogue et formes de légende ; proposer actifs par défaut et archive explicite. L’urgence relève d’une observation |
| Observations / photos | Une observation a exactement un parent. Une photo a une observation. Le QGZ ne fournit pas de couche géométrique pour ces objets | Garder saisie et visionneuse comme références, navigation directe depuis Vues et parents. Préserver la distinction entre « ouvrir le parent » et « localiser cette photo » |
| Territoire / contexte | QGIS affiche communes et fond OSM. Aucune FK vers une commune sur les objets. Les fonds IGN, météo, hydrométrie et LiDAR du web ont leurs propres mécanismes | Conserver fonds et contexte du web. Remplacer l’import administratif par un filtre spatial explicite sur communes |

Le QGZ a été décompressé et son XML lu. Les 32 couches PostgreSQL représentent **21 relations SQL distinctes**, avec un fond OSM en plus et 70 relations de projet. Plusieurs couches partagent la même table et portent des filtres ou rendus différents. Les lignes QGIS du CSV décrivent chaque projection, ses widgets par champ, son formulaire, ses actions et les relations sortantes par couche. Les règles de style du QGZ sont une référence pour le métier. Les mécanismes web de navigation et de sélection conservent la priorité. Les six vues listées dans le catalogue sont livrées par le DDL v0.6.1 ; aucun besoin de réinstaller un ancien schéma Digues pour les interroger.

## Expérimentation sur la démo fictive

Cluster privé initialisé avec initdb, écoute TCP désactivée, socket dans un répertoire temporaire, base dédiée demo_init07a. Après création de PostGIS, import explicitement lancé avec `demo/data/importer_base_neuve.sh demo_init07a --schema gemapi`, puis application de `model/roles.sql` et création de trois logins de test, membres respectivement de Consultation, Prestations et Patrimoine. Le cluster privé a été arrêté après les mesures. Les lectures ont utilisé ces comptes, en transaction read-only avec destination imposée. PostgreSQL 16.15 et PostGIS 3.4.2. Le recours à un socket isolé pour ces mesures n’est pas une nouvelle qualification de l’authentification.

| Contrôle en lecture | Résultat observé et conséquence |
| --- | --- |
| Catalogue et droits | 54 comptages et 54 projections SELECT * LIMIT 1 par profil. Les trois sessions ont lu chacune les 54 relations ; les six vues ont security_invoker=true. Les permissions effectives ont été relevées objet par objet. |
| Prestations | 100 ID distincts ; 88 géométries propres et 12 replis sur végétation. La vue répartit 33 ponctuelles, 32 linéaires et 35 surfaciques. Les 100 ont possede_geometrie vrai ; ce booléen seul ne distingue pas l’origine. Les dates de fin renseignées sur les 100 prestations ne constituent pas un archivage. |
| Patrimoine et végétation | 12 sites et 19 végétations, 4 mobiliers et 2 cheminements directement rattachés. 7 tronçons rattachés à une digue, 7 géométries de ligne, 7 axes de repérage absents. 10 AH, 10 stockages, 13 ouvrages d’AH, 1 section conforme. |
| Référencement | 58 cours d’eau, dont un qualifié ; 57 sans direction. Trois lignes dans digues_carte pour trois digues, toutes à l’état COURS_EAU_NON_QUALIFIE. Les fiches doivent demeurer accessibles quand la référence est dégradée. |
| Vues de liaison | 19 couples prestation/AH et 18 couples prestation/site, sans doublon de couple. Un rapprochement spatial supplémentaire est possible sur la section conforme et le cours d’eau qualifié avec intersection. Ce chemin utilisé par le plugin pour le rapport est indirect. |
| Désordres et autres cibles | 2 désordres, les deux ont une cible tronçon et une géométrie propre NULL. Leurs deux tronçons offrent une géométrie consultable. Les trois tables d’association désordre–objet technique sont vides. L’accès à plusieurs tronçons via objets techniques reste une possibilité structurelle à éprouver ultérieurement avec des cas synthétiques autorisés. |
| Observations et médias | 4 observations dont 3 de désordre et 1 directement sur un équipement. 3 photos sur observations de désordre. Une jointure observations–photos donne 5 lignes pour 4 observations ; l’agrégation conserve 4 fiches. La localisation des 3 photos est indisponible car le désordre cible n’a pas de géométrie. Les deux JPEG disponibles et le troisième fichier volontairement absent sont documentés dans INIT-06. |
| Filtrage territorial | 126 intersections prestation/commune pour 100 prestations. 77 en touchent une, 20 en touchent deux et 3 en touchent trois. INSEE 62718 donne 13 prestations. Le filtre multiple doit dédupliquer les ID ou utiliser EXISTS. |
| EXPLAIN ANALYZE, données fictives locales | Emprise extérieure : 0 ligne, 4,061 ms. Emprise couvrante : 100, 4,002 ms. Page triée de prestations_fiches : 25 lignes, 1,517 ms. Regroupement des photos : 4 lignes, 0,316 ms. 17 index GiST du schéma. L’emprise sur la géométrie effective passe par le COALESCE et des jointures, avec des parcours séquentiels sur ce petit jeu. Ces chiffres ne prédisent pas les coûts sur volume institutionnel. |

Exemples reproductibles après installation dans un cluster jetable. Fixer au préalable le search_path de session à pg_catalog, au schéma installé et au schéma réel de PostGIS. Les requêtes peuvent être exécutées dans une même transaction READ ONLY.

```sql
SELECT origine_mesures, GeometryType(geom), count(*)
FROM prestations_carte GROUP BY 1, 2 ORDER BY 1, 2;

SELECT count(*) AS intersections, count(DISTINCT p.id) AS prestations
FROM prestations_carte p JOIN communes c ON ST_Intersects(c.geom, p.geom);

EXPLAIN (ANALYZE, BUFFERS)
SELECT p.id FROM prestations_carte p
WHERE EXISTS (SELECT FROM communes c
              WHERE c.insee = '62718' AND ST_Intersects(c.geom, p.geom));

SELECT o.id, count(p.id) AS photos
FROM observations o LEFT JOIN photos p ON p.observation_id = o.id GROUP BY o.id;

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, date_debut, intitule FROM prestations_fiches
ORDER BY date_debut DESC, id LIMIT 25;
```

## Témoins historiques et non-régression

Avant intervention, les deux tests d’en-tête ont reproduit leurs deux échecs. Ils attendaient une interface admin, un accès diagnostics et un bouton de session retirés en INIT-06B. L’adaptation vérifie le rejet de l’interface admin, les commandes de connexion/déconnexion du vrai shell, les fonds de Carte et l’absence d’ancien sélecteur. Elle conserve les contrôles du catalogue de désordres des deux interfaces héritées, de l’ordre des commandes, du seuil 700 px, des glyphes, de l’accessibilité et de la bascule. Le comptage des SVG porte désormais sur le groupe d’actions concerné.

| Exécution | Résultat |
| --- | --- |
| pytest, test_app_header.py, test_instance_access.py, test_auth_http.py | 14 tests et 156 sous-cas réussis, dont les 144 couples fermés. Un avertissement de dépréciation Starlette/TestClient. |
| pytest, test_data_view_default.py, test_data_view_builder.py, test_heritage_selection_sync.py | 19 tests et 2 sous-cas réussis sur les comportements hérités de Vues et de sélection. |
| node --test, contexte d’instance, sessions et rendu de formulaires, fiches Base, éditeurs prestation/végétation/AH/cheminement et impression de tuiles | 10 fichiers de test réussis, zéro échec. |
| Inspection QGZ, comptages et plans PostgreSQL | Résultats ci-dessus. Lectures sur les données fictives reconstruites. |
| Qualification future | Aucune recette navigateur de nouvelles couches ou fiches, aucun test de charge sur volume réel, aucun essai d’écriture métier. Les parcours PyQGIS et Docker déjà qualifiés n’ont pas été rejoués pour cette étude. |

## Arbitrages pour la validation

1. Conserver la branche héritée des systèmes d’endiguement. Réexaminer l’arborescence globale et les tableaux après le chantier modèle. Les 18 racines décrites sur la v0.6.1 constituent un relevé partiel du périmètre cible.
2. Confirmer les quatre couches initiales (cours d’eau, repères de digues, tronçons, sites), les filtres d’archive et le choix de conserver la palette Prestations ou d’y introduire le statut QGIS.
3. Définir quelle observation, le cas échéant, détermine la couleur d’urgence d’un désordre. Approbation également attendue sur l’affichage des références hydrographiques non conformes et la distinction entre ouvrages.
4. Confirmer la vue initiale de Base et la présentation des liens directs, techniques et spatiaux dans les catalogues, rapports et filtres. Les liaisons indirectes n’attribuent jamais une nouvelle géométrie à l’objet.
5. Valider le catalogue fermé d’opérations, les bornes de pagination à mesurer et les commandes de consultation ou d’export à qualifier en premier. Aucune incompatibilité de SELECT observée pour les trois profils installés. L’accès au média dépend aussi de la disponibilité du fichier et de l’autorisation du serveur.

Le seul changement hors livrables concerne les deux témoins d’en-tête dans le commit local `a31a67d`. Les sources du runtime, du modèle, des permissions, de la démo et du plugin ne font l’objet d’aucune modification dans ce lot. Le point d’arrêt applicable à INIT-07B et INIT-07C figure dans la [feuille de route](../docs/GEMAPI-ROADMAP.md).
