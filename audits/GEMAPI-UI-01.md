# GEMAPI-UI-01 — En-têtes de Carte et Base

La commande de compte garde sa place dans les deux interfaces. Les commandes métier restent visibles et désactivées jusqu’à la disponibilité de la consultation ou de l’édition. Carte propose un seul accès au dossier personnel dans **Outils → Dossier terrain…**. Base présente une invitation à se connecter sur une ligne.

## Comparaison avec le donneur

Point de départ de la recette avant correction, `gemapi-dev/development` à `e30191e`. Le donneur consulté en lecture seule est `digues-app` à `ebd35689262168a5f353ec7916176797e694b27f`. La reprise initiale du socle avait utilisé `eecec0a44f25a908484b76f838a7e2be0c8cfee5`.

| Composant | Origine de l’écart observé | Correction vérifiable |
|---|---|---|
| Carte, Créer et Outils | Le donneur appelle `positionCompactLandscapeMenu` à l’ouverture et lors des changements de disposition. La consultation `555c37b`, puis l’édition `bb3dc58`, ont inséré les menus après l’initialisation de l’en-tête. Changer `hidden` ouvrait la liste sans publier son abscisse. Le CSS utilisait sa valeur de repli à gauche. | Les commandes figurent dans le HTML produit par `app-header.js` dès son initialisation. Le contrôleur commun applique la mesure existante à Créer, Outils et Paramètres. Il réagit à l’ouverture, au défilement de la navigation, au redimensionnement et au changement d’orientation. |
| Base, Outils et Paramètres | Base possédait son propre raccordement à la fonction de mesure pour Outils. `aaddb57` masquait les groupes de commandes et de paramètres en l’absence de consultation initialisée. | Même contrôleur de positionnement sur les deux écrans. Statistiques, Vues, Requêtes SQL, Outils, Paramètres, Aide et l’onglet Patrimoine conservent leur emplacement. Les actions privées attendent les droits appropriés. |
| Compte et sélection | `be358bc` alternait un lien et un bouton de largeur intrinsèque, avec le soulignement du lien. Le retour vers la sélection Carte pouvait ajouter son libellé variable aux commandes de Base. | Même classe et même largeur réservée à Connexion et Déconnexion. Le retour de sélection reste disponible dans Base, en bas à droite. La déconnexion confirmée rend le shell courant à son état public et efface le contexte de navigation de l’onglet. |
| Dossier terrain | `a12a495` ajoutait un bouton HTML isolé dans l’en-tête et le retirait au changement d’identité. L’outil terrain utilisait aussi l’entrée historique Consultation hors ligne. | L’entrée permanente de Carte appelle le contrôleur terrain existant. Il présente la création, la préparation, le code local, les brouillons, les photos, le verrouillage et la synchronisation selon le contexte. Le code n’est pas affiché sur les captures. |
| Base publique | L’écran d’attente issu de `165719b` réutilisait la présentation d’une grande boîte de dialogue au milieu d’un espace vide. | Une ligne de statut accompagne l’en-tête. Le contenu métier se ferme à la perte de session. Le sélecteur Carte/Base et les préférences locales suivent les règles d’affichage du donneur. |

## Commandes et états

Sur ordinateur et en paysage, le coin gauche d’une liste suit la commande, avec une marge de 8 pixels lorsque le bord de fenêtre impose un décalage. En portrait jusqu’à 1024 pixels, le menu occupe la largeur sous l’en-tête. Fonds de carte, Légende, Recherche, Patrimoine, Statistiques et Vues gardent leurs panneaux respectifs. Le SVG de recherche, les icônes Carte/Base et les quatre états graphiques de l’indicateur réseau sont conservés. Base reste disponible dans le navigateur à partir de 700 pixels. En dessous de ce seuil ou en mode autonome, la navigation héritée utilise Carte.

| Situation | Compte | Carte | Base |
|---|---|---|---|
| En ligne, sans session, après déconnexion ou après expiration constatée | Connexion | Fonds de carte et Outils disponibles. Recherche, Patrimoine, Légende et Créer désactivés. | Message de connexion, préférences locales accessibles, commandes métier désactivées. |
| Session valide | Déconnexion | Consultation après chargement. Créer dépend des capacités de la session. | Consultations et outils qualifiés après chargement. SQL reste fermé. |
| Hors ligne, dossier verrouillé | Connexion désactivée | Outils ouvre la saisie du code personnel. | Le contenu métier reste fermé. |
| Hors ligne, dossier déverrouillé | Connexion désactivée | Le dossier permet la saisie préparée, la consultation locale et le verrouillage. La synchronisation reste désactivée. | Un déverrouillage dans Carte ne donne aucun accès métier à Base. |

Les modifications portent sur la présentation et le cycle des commandes du shell. Le backend, les autorisations PostgreSQL, le format chiffré du dossier et le protocole de synchronisation conservent leurs implémentations INIT-06B et INIT-09.

## Captures comparatives

Les captures proviennent de Chromium, sur une démonstration reconstruite dans une base jetable. Les requêtes vers des fournisseurs externes sont bloquées pendant la recette. Le fond distant peut donc être gris. Les résultats d’alignement utilisent les coordonnées du DOM, indépendamment du chargement des tuiles.

| Parcours | Avant | Après |
|---|---|---|
| Carte, Outils sur ordinateur | [Menu décalé](captures/UI-01/avant-carte-1280-outils.jpg) | [Menu ancré](captures/UI-01/apres-carte-1280-outils.jpg) · [Créer](captures/UI-01/apres-carte-1280-creer.jpg) |
| Carte, portrait 390 × 844 | [Outils](captures/UI-01/avant-carte-390-outils.jpg) | [Outils](captures/UI-01/apres-carte-390-outils.jpg) · [Connecté](captures/UI-01/apres-carte-390-connecte.jpg) · [Déconnecté](captures/UI-01/apres-carte-390-deconnecte.jpg) |
| Base, accès public sur ordinateur | [Panneau Accès aux données](captures/UI-01/avant-base-1280-public.jpg) | [Invitation sur une ligne](captures/UI-01/apres-base-1280-public.jpg) · [Connecté](captures/UI-01/apres-base-1280-connecte.jpg) · [Déconnecté](captures/UI-01/apres-base-1280-deconnecte.jpg) |
| Base, menus ouverts | [Outils sur ordinateur](captures/UI-01/avant-base-1280-outils.jpg) | [Outils sur ordinateur](captures/UI-01/apres-base-1280-outils.jpg) · [Paramètres](captures/UI-01/apres-base-1280-preferences.jpg) · [Outils sur tablette](captures/UI-01/apres-base-768-outils.jpg) |
| Hors ligne et dossier personnel | | [Carte verrouillée](captures/UI-01/apres-carte-390-dossier-verrouille.jpg) · [Déverrouillée](captures/UI-01/apres-carte-390-dossier-deverrouille.jpg) · [Base hors ligne](captures/UI-01/apres-base-768-hors-ligne.jpg) · [Base pendant le déverrouillage de Carte](captures/UI-01/apres-base-dossier-carte-deverrouille.jpg) |
| Session expirée | | [Carte](captures/UI-01/expiration-carte.jpg) · [Base](captures/UI-01/expiration-base.jpg) · [Carte en portrait](captures/UI-01/expiration-carte-portrait.jpg) · [Base en portrait](captures/UI-01/expiration-base-portrait.jpg) |

Les 40 captures figurent dans [la série complète](captures/UI-01/).

## Méthode de qualification

La référence avant correction a été servie depuis une archive Git de `e30191e`. Les trois parcours de référence ont produit six captures. Le donneur et la base persistante n’ont servi à aucune mutation de test.

La nouvelle suite `tests/e2e/gemapi-header.spec.js` mesure x, y, largeur et hauteur des commandes visibles, y compris l’emplacement commun du compte. La comparaison entre états utilise les coordonnées arrondies au pixel CSS et tient compte du défilement horizontal du bandeau. L’ancrage de chaque liste accepte un pixel d’écart avec le bord mesuré. Les tests existants de Carte, Base et terrain attendent désormais la disponibilité d’une commande privée et empruntent le même menu que l’utilisateur.

La recette d’expiration utilise une durée absolue raccourcie dans le processus de test. Elle attend le 401 réel de PostgreSQL via l’API, ramène les onglets au premier plan puis vérifie les commandes et les données privées à l’écran. La recette terrain saisit le code d’un dossier créé en ligne, provoque la coupure réseau et vérifie l’accès local et la fermeture de la synchronisation.

Pour reproduire avec les dépendances de recette du dépôt, PostgreSQL/PostGIS local et le navigateur Playwright installés, exécuter depuis la racine dans l’environnement Python de qualification. Le lanceur crée son propre cluster et son répertoire de médias.

```sh
export PYTHONPATH="webapp/backend:."
export UI_CAPTURES="$PWD/audits/captures/UI-01"
python tests/model/qualify_base_browser.py gemapi-header.spec.js --grep structure
GEMAPI_TEST_ABSOLUTE_SECONDS=80 python tests/model/qualify_base_browser.py gemapi-header.spec.js --grep expiration
python tests/model/qualify_base_browser.py gemapi-base.spec.js gemapi-carte.spec.js gemapi-editing.spec.js gemapi-field.spec.js gemapi-shell.spec.js
```

La vue autonome et les formats téléphone et tablette sont simulés dans Chromium. La recette sur matériel physique reste à faire. Les captures d’expiration utilisent une session valide arrivée à son échéance sur le serveur jetable.

## Vérifications sur l’image locale

Le service Compose `app` a été reconstruit puis remplacé seul avec `--no-deps --no-build --pull never`. Le conteneur applicatif final `1155d8d05eb4` est sain. Les identifiants des conteneurs `db-demo` (`372103a9507b`), `caddy` (`b65cffb978d0`) et `basemap` (`57cc1844d489`) ont été vérifiés avant et après. Les secrets et les volumes de démonstration ont été préservés.

Depuis le proxy de validation, les pages d’accueil, Carte, Base et la santé de l’application répondent HTTP 200. Les six fichiers CSS et JavaScript contrôlés sont identiques aux fichiers du correctif. La synthèse Base renvoie HTTP 401 à une requête anonyme. L’instance est accessible sur [127.0.0.1:8080](http://127.0.0.1:8080).

## Résultats de qualification

| Contrôle | Résultat |
|---|---|
| En-tête, mesures DOM et captures | 4 parcours de structure réussis sur 4. Desktop 1280 × 800 sur les deux interfaces, Carte autonome simulée 390 × 844 et Base 768 × 1024. Le passage en mode connecté, déconnecté, hors ligne ou déverrouillé conserve les positions et les dimensions mesurées. |
| Expiration | 1 parcours réussi sur 1. Le serveur a expiré la session commune aux deux onglets. Les captures desktop et portrait montrent le retour à l’état public. |
| Menu pendant le défilement et le changement de largeur | 1 parcours réussi sur 1. L’accès direct à Base à 699 pixels ouvre Carte. Outils reste ancré après défilement horizontal puis à 850 pixels. Échap ferme la liste et rend le focus à Outils. |
| Tests Python, PostgreSQL, HTTP et assertions JavaScript pilotées par Python | Sur les 53 tests rejoués, 49 ont réussi au premier passage, ainsi que les 222 sous-cas. Le témoin HTML du shell supposait entre autres que le catalogue figurait uniquement dans le gabarit de Base. Après vérification du gabarit commun et des commandes visibles ou désactivées, les deux tests du module en-tête réussissent. Bilan consolidé de cette sélection, 50 réussites et 3 échecs préexistants. |
| Reproduction des trois échecs historiques | Sur l’archive de départ, le module `test_top_navigation.py` présente les mêmes 3 échecs sur 10. Ils concernent `test_editor_map_interaction_creation_contract`, `test_editor_map_interaction_presentation_at_layout_boundary` et `test_existing_geometry_editor_map_interaction_contract`. Ces tests extraient et exécutent des fragments de l’ancien `map.js` par recherche de chaînes. Leurs assertions ont été conservées. |

Le contrôle de changement de compte suit le retour HTTP de connexion, remet l’onglet Base au premier plan et vérifie la déconnexion dans les deux onglets. Le test de préremplissage vérifie séparément les stockages du navigateur avec un compte public éphémère. Ces deux parcours INIT-06B ont réussi.

Le premier passage groupé a aussi montré qu’une commande permanente peut être visible avant la fin du chargement privé. Carte conserve Outils ouvert pendant cette transition et actualise la disponibilité de ses entrées. Les témoins qui attendent la connexion vérifient maintenant un contrôle métier **activé**. Le parcours complet de filtrage communal et le parcours de création dans Carte puis d’édition dans Base ont réussi lors de leurs rejeux ciblés.

**Bilan Chromium, 33 parcours distincts réussis après rejeux.** Le passage groupé de 27 parcours a donné 23 réussites et 4 échecs. Les quatre parcours concernés ont ensuite réussi isolément. Aux trois parcours cités ci-dessus s’ajoutait le renouvellement du Service Worker avant synchronisation multi-onglets. Le témoin écoute désormais également `updatefound`, attend le changement effectif de contrôleur puis vérifie que les deux onglets confirment une seule création SQL. Il a réussi en 1 min 36 s. Le préremplissage dédié et les cinq parcours spécifiques de structure et d’expiration portent le total à 33. Ce total compte chaque scénario une seule fois.

| Suite Chromium | Parcours réussis après rejeux |
|---|---:|
| Authentification et déconnexion | 2 |
| Consultation Carte | 4 |
| Consultation Base | 2 |
| Création et édition | 5 |
| Terrain chiffré et synchronisation | 6 |
| Shell, navigation et outils techniques | 9 |
| Structure et expiration de l’en-tête | 5 |

Le correctif applicatif et les contrats sont au commit `56f8e92`. Les captures, les témoins de non-régression et ce rapport constituent le commit local de qualification suivant. La base du modèle est toujours la v0.7.0. Le point d’arrêt est la validation visuelle du responsable.
