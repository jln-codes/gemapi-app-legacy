# GEMAPI-INIT-09 — Travail de terrain hors ligne

## Résultat et périmètre

Après le point de passage d’INIT-08, le dossier personnel permet de préparer des fiches en ligne, de rouvrir Carte hors réseau, de consulter et modifier les fiches préparées, de créer les objets permis par le formulaire, de conserver les brouillons et originaux, puis de synchroniser sous le même compte PostgreSQL. Une émission privée de sa confirmation serveur reste en attente de rapprochement. Les essais destructifs ont utilisé des installations fictives jetables. Le contrat d’exploitation décrit le parcours utilisateur, le format de stockage et les conditions de reprise. [Dossier terrain](../docs/GEMAPI-TERRAIN.md)

| Composant hérité | Adaptation |
|---|---|
| Service Worker et shell Carte | Précache des scripts de terrain. Les documents et scripts publics permettent le démarrage hors réseau. Les données privées transitent par les lectures authentifiées ou la base chiffrée de l’appareil. Le cache des fonds conserve son fonctionnement indépendant. |
| Panneau Consultation hors ligne | Réouverture du panneau depuis Outils et depuis le shell sans session. Préparation explicite d’une ou plusieurs fiches, consultation des liens et des photos, indication des contenus partiels, verrouillage et commande de synchronisation. |
| Formulaires de Carte, géométrie et GPS | Même formulaire à sections pour l’intention locale et l’édition en ligne. Les brouillons contiennent champs, sélection, dessin, état du relevé et originaux. Le classement familial et les règles des mutations sont ceux d’INIT-08. |
| Projection IndexedDB v5 | Conservation des magasins, des transactions strictes et du refus des formats incompatibles. Les nouveaux dossiers ont une base opaque par code personnel avec manifeste et originaux chiffrés. Une opération locale qui rattache un original écrit son intention et ses octets dans une transaction. Les anciennes projections ne sont ni converties ni effacées. |
| Coordination de replay | Réutilisation de Web Locks dans le moteur existant. La revendication persistée avant émission protège deux onglets concurrents. Le registre de dépendances relie les UUID attribués localement, les révisions et les réponses PostgreSQL. |
| Connexion individuelle et mutations | Deux lectures techniques privées pour l’identité et la préparation. Envoi sur les chemins de mutation d’INIT-08 sous contrôle du contexte de session, des permissions courantes, des révisions de ligne et des dépendances. La confirmation déclenche le rafraîchissement des consultations Carte et Base. |

Le chiffrement au repos et le rattachement à une génération administrée comblent deux manques du système hérité. Le reçu SQL historique et son journal multibase sont absents du DDL v0.7.0. La vérification de l’identité et des références s’appuie sur le modèle installé, son empreinte, les OID de la base, du schéma et du rôle ainsi que deux UUID d’exploitation. Le renouvellement de la génération avant une restauration relève de l’administrateur. Aucun secret PostgreSQL n’entre dans le dossier local.

## Préparation, synchronisation et incidents

Les nouvelles lectures sont `GET /api/terrain/identite` et `GET /api/terrain/preparation/{famille}/{id}`. Le serveur utilise la session individuelle, un registre fermé de familles et une transaction de lecture cohérente. Le paquet borne à cinquante la première liste de relations et les premiers choix de chaque sélecteur. Il conserve en plus les références déjà choisies. La préparation d’une fiche liée et celle des fonds sont des actions explicites. Les lignes du modèle, les données de démonstration et les rôles SQL restent ceux de MODEL-07.

Le client réserve chaque émission sous verrou et conserve l’intention initiale. Le serveur applique les droits actuels, l’origine, le contexte, les révisions et les contraintes PostgreSQL dans la transaction. Une référence modifiée, une suppression de parent, une modification concurrente ou un retrait de droit arrête l’opération. La vérification du rattachement à l’utilisateur s’applique aussi au précontrôle d’un transfert de photo et avant sa liaison définitive. Le refus d’un droit conserve l’original. Un autre compte ne peut pas synchroniser le dossier. Un conflit conserve les valeurs préparées et offre la consultation de l’état serveur.

Le téléphone peut perdre le réseau après le commit SQL ou après publication de l’original. L’absence d’un UUID dans une lecture ultérieure ne prouve pas l’absence de commit. Une recette SQL a créé l’objet puis l’a supprimé depuis une autre connexion. Avec la v0.7.0, cet historique et celui d’une création jamais reçue ne laissent aucun reçu distinguable pour le client. **L’émission ambiguë et ses dépendantes restent suspendues**. Les tentatives ultérieures ne la réémettent pas. Les autres intentions indépendantes peuvent continuer. Une décision sur un éventuel mécanisme de reçu durable relève du responsable du modèle.

## Qualification

| Recette | Résultat observé |
|---|---|
| PostgreSQL/PostGIS et HTTP | 24 tests et 222 sous-cas réussis dans la suite conjointe Carte, Base, édition et terrain. Un rejeu dédié des 4 tests terrain, dont un complément Prestations, a également réussi. Les résultats se recoupent. |
| Identité et permissions | Les trois profils sur un schéma au nom personnalisé. Renommage de rôle, suppression et recréation sous le même login, révocation, changement de modèle, rotation de génération et référence privée d’une autre identité. Prestations a pu écrire avec un référentiel en lecture seule. Le retrait de ses droits a refusé le précontrôle média. |
| Conflits | Modification de fiche par un second client web, révision de référentiel modifiée et parent supprimé par SQL direct sur la base jetable. Le client SQL direct représente une écriture extérieure comparable à QGIS. Aucun client QGIS physique n’a participé à cette recette. |
| Unités et témoins techniques | 18 tests de sessions HTTP, de registre de sessions, de projection et de replay réussis. Huit fichiers JavaScript de formulaires, géométries, fonds et styles réussis. Six parcours Chromium hérités réussis pour la transaction IndexedDB, les formats antérieurs, les médias dépendants et la projection périmée. |
| Chromium consolidé | **25 parcours réussis ensemble en 5,3 minutes** sur la révision livrée. Deux parcours Base, quatre Carte, cinq d’édition, six de terrain et huit de shell. Les huit parcours Base et terrain avaient également réussi ensemble sur un cluster distinct. |
| Chromium terrain | Réouverture hors réseau, refus d’un mauvais code, compte différent, réauthentification, modification GPS en écran étroit, original restauré à l’octet, dépendances observation → photo → original, renvoi après commit interdit, deux synchronisations concurrentes et vérification du contenu chiffré. Deux onglets réels ont retrouvé la même intention après renouvellement du Service Worker. Une seule requête de création est partie et les deux onglets ont relu sa confirmation. |
| Quota et fermeture | Un processus Chromium avec profil persistant a été fermé, puis un nouveau processus a rouvert le même dossier hors réseau. Un refus de quota simulé a préservé l’état déjà validé. Après retour de capacité dans le même processus, le code a permis de récupérer la transaction et son original. |
| Cache et cryptographie | Vérification des blocs chiffrés et de l’absence des secrets témoins dans les métadonnées. Une modification d’un bloc a fait échouer le contrôle d’intégrité. Les réponses privées d’authentification, de préparation et de photographies sont absentes des caches inspectés. |

Sur cinq lectures HTTP locales par opération, la médiane était de 167 ms pour l’identité (229 octets JSON) et de 386 ms pour la préparation d’une prestation fictive (46 756 octets JSON, médias exclus). Les autres recettes tournaient sur la même machine. Ces chiffres ne mesurent pas la latence d’un serveur distant.

Deux exécutions intermédiaires ont dépassé les cinq secondes d’attente de l’ancienne assertion de visibilité au chargement d’une fiche. La recette attend désormais le succès de la lecture métier avant de vérifier la visibilité et de préparer la fiche. Une autre exécution concurrente a dépassé l’attente de la synthèse de Base. Son témoin attend désormais la disponibilité de Carte puis la réponse HTTP de synthèse, tout en contrôlant les huit groupes affichés. Le test à deux onglets a aussi révélé que le second pouvait afficher le statut transitoire « Émission à vérifier » avant que le premier ait enregistré sa confirmation. Le replay manuel attend désormais la libération du verrou avant de relire l’état durable. Les sessions et données du navigateur ont été créées dans des profils jetables.

## Limites et décisions

- Les essais GPS, réseau, quota, écran étroit et renouvellement du shell sont logiciels. Une journée terrain avec smartphone et tablette reste nécessaire pour la caméra, les interruptions par le système, les permissions matérielles, le GPS dans la durée et la pression réelle du stockage.
- Le code personnel est requis après fermeture et verrouillage. La conservation dépend du profil navigateur, du stockage disponible et de la protection du code par son détenteur. Une écriture qui n’a pas reçu de confirmation locale avant la fermeture forcée peut être perdue. Les fichiers de préparation portent uniquement sur les fiches explicitement demandées.
- Le rôle d’un compte public reste partagé même quand les dossiers locaux ont des codes distincts. Pour nommer individuellement les auteurs en SQL, les opérateurs de production utilisent chacun leur rôle PostgreSQL.
- Les conflits s’examinent sous la bonne identité. La fusion automatique, l’acceptation manuelle d’un faux reçu et l’ajout d’un journal SQL ne figurent pas parmi les opérations livrées. Le modèle commun devra faire l’objet d’un arbitrage si un replay entièrement automatique des émissions ambiguës est exigé.
- Les opérations géométriques complexes et tous les cas métier ne disposent pas chacun d’un essai physique de bout en bout hors ligne. Les permutations des relations, les contraintes et les permissions des mutations ouvertes sont qualifiées côté serveur par INIT-08. Les suppressions et détachements physiques restent en ligne.

## Bilan des deux chantiers

INIT-08 a ouvert 44 contrats d’écriture, dont 28 couples issus des 100 historiques encore fermés. Le contrôle intermédiaire a permis d’engager INIT-09. Le dossier terrain réemploie ces écritures. Le total historique demeure de **44 lectures ouvertes, 28 écritures ouvertes et 72 couples fermés**. Les deux lectures terrain supplémentaires ne proviennent pas de cet inventaire historique. [Matrices et recette INIT-08](GEMAPI-INIT-08.md)

Les chantiers CRS, territoire, nouvelle démonstration près de Lyon et filtrage de l’arbre Patrimoine restent inscrits dans la feuille de route. La démonstration courante et ses coordonnées sont conservées pour la validation visuelle. [Feuille de route](../docs/GEMAPI-ROADMAP.md)

## Validation locale et traçabilité

La webapp locale est accessible sur [127.0.0.1:8080](http://127.0.0.1:8080/). Le seul conteneur recréé est `gemapi-dev-app-1` (`38d59c334f79`, sain). Les deux UUID de terrain ont aussi été vérifiés dans le conteneur. L’image est `sha256:9ccbbc398534fdccc9d7410d88a3b33dbe4401d9678b074312919b86c46bb9c7` et l’identifiant du shell servi est `f5d7a50ef74b`. PostgreSQL `372103a9507b`, Caddy `b65cffb978d0`, le renderer `57cc1844d489` et les conteneurs digues-app ont conservé leurs identifiants. Les deux UUID terrain ont été ajoutés à la configuration privée locale. Le démarrage de la nouvelle webapp demande une nouvelle connexion. Les comptes et la base de validation ont été préservés.

Onze contrôles HTTP anonymes sur chacune des deux origines `127.0.0.1` et `localhost` ont vérifié l’accueil, Carte, Base, la santé, le build, les deux refus d’accès privé et quatre empreintes de scripts servis. Utiliser la même origine pour préparer et rouvrir un dossier. Les tests d’écriture et de synchronisation ont exclusivement utilisé les clusters jetables.

| Commit | Jalon |
|---|---|
| `bb3dc58` | Mutations v0.7.0 et adaptations Carte/Base d’INIT-08. |
| `0cda247` | Qualification intermédiaire et exigences à inscrire pour les prochains chantiers. |
| `a12a495` | Dossier chiffré, préparation, synchronisation et tests d’INIT-09. |

La branche est `development`. Les ajouts préexistants d’exploitation dans `compose.yaml`, le document `GEMAPI-ROADMAP.md` à la racine et `audits/GEMAPI-ENV-LOCAL.md` ont été laissés hors des commits du lot. Le fichier `.env` demeure ignoré par Git. Le relevé final en lecture seule indique digues-app à `ebd35689` sur `development`, deux commits en avance sur sa référence distante locale, et gemapi-app-sirs à `90bf369` sur `gemapi-app-sirs`. Leurs arbres de travail sont propres.
