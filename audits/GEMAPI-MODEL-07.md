# GEMAPI-MODEL-07 — Systèmes d’endiguement et modèle v0.7.0

La version soumise à validation rétablit la hiérarchie système d’endiguement → digues → tronçons. Le système sert de regroupement patrimonial. La démo fait apparaître les deux sens de la relation dans QGIS. Le raccordement métier web relève des futurs chantiers INIT-07B et INIT-07C.

## Sources et arbitrage

Le départ effectif sur `development` était `0e973de`, qui rectifie le bilan INIT-07A `85af474`. La comparaison porte sur le DDL de digues-app `digues_app/target/schema_current.sql`, à la révision de dérivation `eecec0a44f25a908484b76f838a7e2be0c8cfee5` puis à `ebd35689262168a5f353ec7916176797e694b27f`. Entre ces révisions, le différentiel de ce DDL porte sur les équipements de mesure. La définition de `public.systemes` et la relation depuis `public.digues` sont identiques. Le modèle commun de départ vient de gemapi-app-sirs à `90bf36947be15f834905f20f73148adc9c45d197`. Les deux donneurs ont servi en lecture seule.

| Élément du donneur | Décision v0.7.0 |
| --- | --- |
| `id uuid`, clé primaire avec `gen_random_uuid()` | Même identité technique et même générateur. |
| `libelle text NOT NULL` | Repris, obligatoire. |
| `designation text`, `commentaire text`, `classement text`, `niveau_protection text` | Repris, facultatifs. Aucun catalogue ajouté. |
| `population_protegee integer` | Repris, facultatif, avec le type et les contraintes du donneur. |
| `valid boolean NOT NULL`, `version bigint NOT NULL DEFAULT 1` | Validité initiale fausse suivant la convention commune. La version avance à chaque mise à jour et reste comprise entre 1 et 9 007 199 254 740 991. |
| `created_by uuid`, `edited_by uuid` | Le modèle commun applique ses champs `cree_le`, `modifie_par` et `date_modification`. L’auteur est le login PostgreSQL individuel via `session_user`. |
| `zone_protegee geometry(Geometry, SRID métier)` | Géométrie du donneur écartée. Le système se localise par les descendants disposant d’une géométrie. Une zone de protection délimitée porterait une sémantique distincte de cette sélection. |
| `gestionnaire_decret_id uuid`, `gestionnaire_technique_id uuid` | Ces deux FK utilisent `public.organismes`, référentiel absent du modèle commun. Leur intégration demanderait une décision d’extension. Aucun champ de remplacement créé. |
| `digues.systeme_endiguement_id uuid` facultatif chez le donneur | Obligatoire dans GEMAPI. Suppression restrictive et index de recherche des digues d’un système. |

Les composants web hérités comprennent le menu partagé (`app-header.js`), le panneau et la sélection des descendants (`heritage-panel.js`), la fiche (`base-detail-registry.js`), les formulaires Carte (`map-form-hosts.js`) et les Vues (`data-view-default.js`). Les définitions historiques des opérations figurent dans `deferred_handlers.py`, leur fermeture dans `protected_routes.py`. Les six couples dédiés couvrent GET/POST de collection, GET/PUT de fiche et GET de catalogue des désordres en JSON ou PDF.

## Différentiel vérifié

| Mesure | v0.6.1 | v0.7.0 |
| --- | ---: | ---: |
| Tables métier | 22 | 23 |
| Tables associatives | 4 | 4 |
| Référentiels | 22 | 22 |
| Total des tables | 48 | 49 |
| Colonnes des tables | 431 | 444 |
| Clés étrangères internes / externes | 109 / 0 | 110 / 0 |
| Valeurs initiales des référentiels | 298 | 298 |
| Vues métier | 6 | 6 |

Les 13 colonnes supplémentaires sont les 12 de `systemes` et la FK de `digues`. PostgreSQL applique `NOT NULL REFERENCES systemes(id) ON DELETE RESTRICT`. L’index `digues_systeme_endiguement_idx` couvre la colonne enfant. Les deux déclencheurs de la table réemploient l’horodatage et le versionnement communs. Aucun lien direct n’a été ajouté aux prestations, désordres, observations ou photos. La digue reste la parente du tronçon. Les typmods géométriques et EPSG:3950 sont conservés.

La fonction transactionnelle `digue_enregistrer` reçoit l’UUID du système en dernier argument. En création elle insère le rattachement. En modification elle tient compte de ce champ dans la comparaison des attributs et garde le contrôle de concurrence. Elle s’exécute avec les droits de l’appelant. La revalidation du repère conserve le système et l’audit de la digue lorsqu’aucun attribut parent ne change.

Les 243 contraintes cataloguées dans la v0.6.1 ont exactement les mêmes noms et définitions en v0.7.0. Trois contraintes s’ajoutent dans `pg_constraint` de PostgreSQL 16, la PK du système, la borne de version et la FK. Les six définitions renvoyées par `pg_views` sont identiques. L’installateur contrôle le SHA-256 du SQL et adapte les identifiants au schéma configuré. L’admission web compare l’empreinte de structure `eddb066936c92588204a4a9c70ed47e4`.

Le SQL, le Mermaid et le PDF courants sont les trois fichiers `model/schema_v0.7.0.*`. Le test de catalogue confronte les entités, colonnes, types, obligations, clés, relations et valeurs du Mermaid à PostgreSQL. Le PDF de 73 pages est produit par `model/documentation.py` à partir du catalogue installé et des annotations Mermaid. La table des systèmes est en page 39. Deux générations du dictionnaire sur la même installation et avec ReportLab 5.1.2 ont produit des PDF identiques octet pour octet. La v0.6.1 reste consultable dans Git. La procédure d’installation sur base neuve figure dans [la documentation du modèle](../model/README.md).

## Démonstration et permissions

| Système fictif | UUID | Digues |
| --- | --- | ---: |
| Système fictif des Prés | `162c4869-a992-4ae2-8d95-32388a74076d` | 2 |
| Système fictif des Saules | `cc364ffe-5975-4c6c-b726-669aa8f24307` | 1 |

Le générateur affecte chaque UUID de digue du GeoPackage source à un système nommé. Les trois digues, les sept tronçons, les 100 prestations (88 géométries propres et 12 replis), les deux désordres, les quatre observations et les trois photographies patrimoniales sont conservés. Les chemins et fichiers médias ainsi que les GeoPackages sont ceux de la livraison précédente.

Deux installations jetables de la démo, l’une depuis le SQL et les données au commit `0e973de`, l’autre depuis l’import courant, ont servi à comparer les 48 tables historiques et les six vues. Les **54 empreintes de contenu concordent**, après exclusion de la nouvelle FK et des champs propres à l’import (`cree_le`, `date_modification`, `modifie_par`, `date_validation`). Les UUID, attributs métier, géométries, signatures et relations préexistantes participent à cette comparaison. La nouvelle FK est vérifiée séparément pour chacun des trois UUID. Les 100 prestations ont l’empreinte SHA-256 `c21b4f4701fa4786ad153c2e15824e71fa77e2ed745bba5e488ce56853652656` dans la recette de reconstruction.

Les profils Consultation et Prestations lisent `systemes`. Patrimoine peut lire, créer, modifier et supprimer dans les limites de la FK. Le grant d’exécution suit la nouvelle signature de `digue_enregistrer`. Pour les 54 tables et vues préexistantes, les 1 134 vérifications comparatives entre les deux versions (trois profils × sept privilèges × 54 objets) donnent le même résultat. Le propriétaire et l’installation restent distincts du fonctionnement normal.

## QGIS et propositions de consultation

Le projet comprend 33 couches PostgreSQL, un fond OSM et 71 relations. Les 33 couches historiques, fond compris, gardent leurs identifiants et sources. Les 70 relations antérieures gardent leurs partenaires et identifiants. Dans le groupe Digues, la table non spatiale Systèmes d’endiguement présente ses digues. Le widget de la digue emploie `digues_systeme_endiguement`. La recette PyQGIS ouvre les couches, parcourt la relation dans les deux sens pour les trois digues et vérifie le sélecteur. Le générateur continue de dériver ses projets du QGZ de référence et du service libpq `gemapi_demo`. Dans le plugin 0.8.7, le formulaire de digue exige un système en création et sélectionne le système courant en modification.

Les propositions [Carte](../docs/GEMAPI-LAYERS-PROPOSAL.md), [Base](../docs/GEMAPI-BASE-PROPOSAL.md), [API](../docs/GEMAPI-READ-CONTRACTS-PROPOSAL.md) et [l’inventaire](GEMAPI-INIT-07A-INVENTORY.csv) intègrent la hiérarchie. Le panneau Patrimoine garde la sélection et le zoom des descendants. Un système sans descendant localisable reste consultable. Les Vues et statistiques filtrent par la FK. Les catalogues suivent les chemins existants et comptent une fois chaque désordre accessible par plusieurs descendants. Le rapport historique d’INIT-07A décrit toujours la v0.6.1. Le présent arbitrage remplace ses conclusions de suppression concernant les systèmes.

## Qualification

| Vérification locale | Résultat |
| --- | --- |
| `test_sirs_postgis.py` | 30/30. Deux implantations de PostGIS, schéma attribué, coexistence, catalogue, audit, concurrence, rattachement multiple, refus d’une FK absente ou inconnue et de la suppression d’un système utilisé. |
| `test_roles_postgres.py`, `test_session_identity.py` | Trois profils vérifiés avec PostGIS dans `public` et `extensions`. Connexions individuelles SCRAM, auteur SQL, expiration et révocation vérifiés. |
| `test_demo_local.py`, `test_demo_import.py`, `test_demo_topologie.py` | Trois reconstructions comparées par la première suite, dont une dans `Territoire d'essai`. Deux imports Docker complets avec vérifications de géométries, photos, quantités et refus de réimport. Topologie des 100 prestations vérifiée. |
| `test_auth_http.py` et `test_instance_access.py` | 12 tests et 156 sous-tests réussis. Les 144 couples métier restent fermés, y compris pour un utilisateur authentifié. |
| Image applicative Docker et Chromium | Même image `sha256:6f3efe519e1c144bca9a5e770035e278f2895c4a69b04d7bbca77e9d22cb3961` sur socket Unix et en TCP/TLS sur deux hôtes SQL Docker distincts (`sql` et `sql-b`). Trois identités admises. Attribution, ACL, état idle, rollback, révocation, arrêt DBA, redémarrage et restitution après coupure TCP vérifiés. 11 scénarios Chromium distincts réussis sur connexion, changement d’utilisateur, shell, branding, GPS et navigation Carte/Base. |
| QGZ et plugin | Projet régénéré deux fois à l’identique. Relations et widgets vérifiés sur PostGIS avec un lecteur. Création, modification, revalidation et suppression de digues éprouvées sous QGIS 3.44.15. Les suites couvrent aussi les géométries, le rattachement patrimonial, les prestations et les droits Lecture/Prestations. |
| ZIP et inventaire | ZIP 0.8.7 reconstruit et contrôlé, SHA-256 `5a7857be06ae639579097a25d6341574138e7d5cfe53b5b1a0b79e882c65ff9b`. Inventaire CSV de 996 entrées, dont 55 objets SQL, 34 couches QGIS, 144 routes et 19 tableaux candidats. |

Les 15 suites PyQGIS et plugin couvrent notamment 22 tests de sections AH, 8 tests d’associations hydrographiques, 12 tests de focus prestation, 12 tests de données de rapport et 4 tests de la démonstration AH avec génération PDF activée. Les scripts de parcours natifs vérifient aussi les boutons, les formulaires et les exports.

Les premiers passages ont détecté deux attentes de comptage héritées en PyQGIS et une liste de tables modifiables du test SQL qui omettait la nouvelle table. Les contrôles corrigés exigent la couche, la relation, le droit d’écriture Patrimoine et les deux refus d’écriture. La recette cartographique ouvre aussi le sélecteur et vérifie les UUID dans les deux directions.

Sur le deuxième hôte SQL Docker, un premier passage Chromium a dépassé le délai de cinq secondes en attendant le bouton Déconnexion après la navigation vers Carte. Le scénario complet de cet hôte a été rejoué sur la même image avec les mêmes délais. Les deux tests Chromium sont passés, ainsi que les contrôles SCRAM, transactions, perte de connexion et nettoyage. Le premier hôte avait réussi ses dix scénarios et la recette socket son scénario de production. La qualification distante physique demeure prévue dans DEPLOY-01.

La recette optionnelle des rapports a détecté un nom de photographie indisponible constitué d’un UUID que le rapport détaillé imprimait. La référence média et cette logique d’affichage préexistaient à MODEL-07. Le plugin conserve les noms de fichiers lisibles et présente le type de fichier pour un nom uniquement constitué d’un UUID. Le test exerce la résolution des photos à partir du projet de démonstration et exige le maintien du nom lisible. Les six PDF générés comptent respectivement 11 pages pour le parent AH, 8 pour le stockage, 1 pour l’ouvrage, 1 pour le cours d’eau, 14 pour la synthèse globale et 3 pour la synthèse du parent. Les quatre tests de cette suite passent avec le projet de démonstration et ses chemins photo. Aucune donnée photographique n’a été modifiée.

## Reproduction, limites et point d’arrêt

Installer PostGIS dans une nouvelle base jetable dédiée, puis utiliser les procédures de [reconstruction de la démonstration](../demo/README.md) et de [configuration QGIS](../plugin/README.md). Les commandes suivantes s’exécutent depuis la racine du clone.

```sh
bash demo/data/importer_base_neuve.sh demo_locale --schema gemapi
python3 plugin/tools/build_plugin.py
/usr/bin/python3 plugin/tools/projet_qgis.py --generer demo/verification.qgz
/usr/bin/python3 tests/model/test_sirs_postgis.py
/usr/bin/python3 tests/model/test_demo_local.py
QT_QPA_PLATFORM=offscreen /usr/bin/python3 plugin/tests/test_mod_geom_project.py
QT_QPA_PLATFORM=offscreen DEMO_AH_PDFS=1 /usr/bin/python3 plugin/tests/test_demo_ah_reports.py
```

QGIS a été éprouvé sous Linux avec le schéma de référence `gemapi`. La personnalisation du schéma QGIS relève de QGIS-02. La recette Windows et celle sur une machine SQL physiquement distante restent différées. Le dictionnaire et le jeu fictif visent une installation neuve. Une base v0.6.1 existante demande un chantier de migration distinct et l’admission web signale son empreinte incompatible.

Le code et les références du modèle sont dans le commit local `c7736a8`. Le correctif des rapports et son test sont dans `017f5c0`. Les menus, fiches, formulaires et sélecteurs web attendent leur raccordement. La validation humaine de la v0.7.0 précède toute reprise d’INIT-07B et INIT-07C. Le fichier local non suivi `GEMAPI-ROADMAP.md` à la racine a été préservé. Les donneurs conservent leur branche et leur SHA initiaux. Leurs arbres de travail étaient propres aux deux relevés. La branche de digues-app comptait déjà deux commits d’avance sur son suivi local.
