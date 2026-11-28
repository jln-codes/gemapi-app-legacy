# INIT-07A — Faire évoluer la légende et les couches de Carte

**Proposition pour validation.** Le gestionnaire actuel garde ses cases, ses dépliants, son ordre de dessin, la sélection Leaflet et le lien vers Base. Les changements portent sur les entrées que l’utilisateur peut activer et sur l’identité des objets au clic. Le shell technique livré par INIT-06B reste celui qui s’exécute aujourd’hui.

**Systèmes d’endiguement (MODEL-07).** Conserver le menu, le panneau Patrimoine et la navigation Carte ↔ Base. Dans l’arbre, développer un système pour sélectionner ses digues puis leurs tronçons. Le zoom et la surbrillance utilisent les géométries lisibles des repères de `digues_carte` et de `troncons`, chargées en lot par identifiant de digue. Le système reste sélectionnable si aucun descendant n’est localisable. Conserver les styles et les 16 représentations proposées. Le système est un regroupement sans géométrie propre. Le raccordement web attend INIT-07B.

## Du gestionnaire hérité au gestionnaire proposé

| Avant dans Carte | Décision | Après proposé |
| --- | --- | --- |
| Fonds, paquets hors ligne et sélecteur technique | CONSERVER | Fonds de carte et crédits existants. Même commande en mode terrain. |
| Tronçons, tronçons de lit, éléments morphologiques | ADAPTER / SUPPRIMER | Groupe **Hydrographie**, cours d’eau. Groupe **Digues et tronçons**, repères de digues et tronçons. Retirer les deux catégories de lit dépourvues de modèle. |
| AH réglementaire et zones de stockage | ADAPTER | Groupe **Aménagements hydrauliques**, ouvrages d’aménagement, zones de stockage et sections référencées. L’AH lui-même se choisit dans Patrimoine. |
| Végétation, mobilier, cheminements | COMPLÉTER | Groupe **Milieux terrestres**, sites puis les trois catégories existantes. L’arbre de sélection permet aussi de les retrouver sous leur parent effectif. |
| Équipements, ouvrages particuliers et réseaux techniques | ADAPTER / SUPPRIMER | Groupe **Ouvrages et équipements**, ajouter les ouvrages hydrauliques. Retirer les réseaux techniques sans table dans le modèle. |
| Prestations et désordres | ADAPTER | Groupes **Interventions** et **Suivi**. Conserver maître/détails et formes des symboles. Les observations et photos restent accessibles dans la fiche et dans Base. |
| Territoire administratif importé | ADAPTER | **Territoire**, contours des communes et sélection par nom ou INSEE. |
| Hub’Eau, Météo-France et LiDAR | CONSERVER | **Contexte**, préserver bascules, styles, échéances et opacité. GPS, trace en cours et surbrillance restent des superpositions techniques. |

## Catalogue pour validation

Les sources ci-dessous sont relatives au schéma privé de l’instance. Un clic conserve l’identité de la représentation et ouvre la fiche de la famille indiquée. Pour un repère, transmettre aussi bien son ID que celui de la digue. La colonne « départ » concerne une future première ouverture avec lecture autorisée. Les choix individuels du gestionnaire restent prioritaires.

| Famille | Avant | Après, au clic | Source et colonne | Style | Départ | Attributs |
| --- | --- | --- | --- | --- | --- | --- |
| Territoire | outil Territoire | Limites communales | `communes.geom` | contour discret du QGZ | à la demande | insee, nom |
| Hydrographie | segments de lit retirés, contrôle de lignes repris | Cours d’eau | `cours_eau.geom` | catégories QGIS type_ecoulement | initial | nom, type_ecoulement, direction, valide |
| Digues et tronçons | digues dans l’arbre | Repères de digues | `digues_carte.geom` | rive et état du QGZ | initial | digue_nom, riviere_nom, rive, etat_referentiel |
| Digues et tronçons | Tronçons | Tronçons | `troncons.geometry` | gris Leaflet #5b6470 adapté au type | initial | designation, type_troncon_id, valid |
| Aménagements hydrauliques | Zones de stockage | Zones de stockage | `ah_stockage.geom` | bleu Leaflet #1769aa, aplat à 40 % | à la demande | nom, categorie, surface_ha |
| Aménagements hydrauliques | AH agrégé | Ouvrages d’aménagement | `ah_ouvrage.geom` | trait QGIS ouvrage AH | à la demande | nom, ah_id |
| Aménagements hydrauliques | AH agrégé | Sections référencées | `ah_sections_carte.geom` | pointillé QGIS par état | à la demande | ah_id, cours_eau_id, etat_reference |
| Milieux terrestres | patrimoine sans couche site | Sites terrestres | `sites_terrestres.geom` | remplissage et contour QGIS du site | initial | nom |
| Milieux terrestres | Végétation | Végétation | `vegetation.geometry` | vert Leaflet #3f7d44 | à la demande | designation, famille_vegetation |
| Milieux terrestres | Mobilier | Mobilier | `mobilier.geometry` | brun Leaflet #8a5a2b | à la demande | designation, type_id |
| Milieux terrestres | Cheminements | Cheminements | `cheminements.geometry` | ocre Leaflet #7a6f22 | à la demande | designation, type_cheminement_id |
| Ouvrages et équipements | objets liés du patrimoine | Ouvrages hydrauliques | `ouvrages_hydrauliques.geometry` | symbole géométrique Leaflet de la famille ouvrages, distinction à valider | à la demande | designation, type_id, longueur |
| Ouvrages et équipements | Ouvrages particuliers | Ouvrages particuliers | `ouvrages_particuliers.geometry` | violet Leaflet #6f4a8e | à la demande | designation, type_id |
| Ouvrages et équipements | Équipements de mesure | Équipements de mesure | `equipements_mesure.geometry` | bleu-vert Leaflet #00838f | à la demande | designation, type_id |
| Interventions | Prestations | Prestations | `prestations_carte.geom` | magenta Leaflet #b04a7f, trois formes, statut en fiche | à la demande | intitule, statut_id, quantite, unite, origine_mesures |
| Suivi | Désordres | Désordres | `desordres.geometry` | rouge Leaflet #c92f3c, urgence seulement après arbitrage | à la demande | designation, type_desordre_id, date_debut, date_fin |

Le CSV décrit pour chaque entrée SQL les colonnes, le type déclaré, la contrainte spatiale, les géométries effectivement rencontrées et les droits observés. Les six vues y donnent leurs sources. Pour chaque couche, demander USAGE sur les schémas concernés, SELECT sur la projection et les relations lues, EXECUTE sur les fonctions utilisées. Le catalogue de lecture détaille les dépendances supplémentaires si un filtre utilise les communes, les référentiels ou une vue invocatrice.

## Gestes de consultation et règles géographiques

- **Prestations.** Conserver les gestes pour point, ligne et polygone, y compris Multi*. Un clic présente titre, statut, quantité et unité, puis distingue « géométrie de la prestation » et « géométrie du rattachement ». La vue applique déjà le repli. Les 12 replis fictifs viennent de la végétation. La quantité déclarée reste visible indépendamment de la longueur ou surface mesurée. QGIS répartit les 100 entités en trois couches et les colore par statut. Une seule entrée web avec bascule par forme préserve la légende existante. Le choix du statut comme couleur principale reste à valider.
- **Digues et sections.** Montrer le cliché de référence, sa rive ou ses fractions, et l’état calculé par la vue. Permettre la consultation d’une référence modifiée ou d’un cours d’eau non qualifié avec le signe distinctif QGIS. L’opérateur garde ainsi accès aux trois digues de la démo. Le clic sur une section conduit à la section, avec liens vers AH et cours d’eau. L’AH sans géométrie offre « voir les éléments » dans sa fiche.
- **Tronçons et équipements.** Dessiner la géométrie physique lorsqu’elle est disponible. L’axe facultatif de repérage est une information technique distincte. Les sept axes fictifs sont NULL. Conserver l’indication du type de tronçon et son identité même si sa géométrie manque.
- **Désordres.** Proposer la géométrie propre et le filtre actifs par défaut. Les deux désordres fictifs sont sans géométrie propre. Leurs fiches permettent de centrer sur le tronçon avec l’action explicite « voir le rattachement ». Aucun point calculé au centre du tronçon. Conserver les trois symboles, le maître et le dépliant. L’ancienne palette compte six entrées dont « Urgence 2 ». Le référentiel actuel contient 1, 3, 4 et 99. L’urgence appartient à une observation. Valider l’éventuelle règle pour choisir une observation et les cas « indéfini » ou « sans observation » avant d’activer les couleurs par urgence.
- **Observations et photos.** Aucune colonne géométrique. Suivre le parent lisible, avec un libellé précis comme « voir l’équipement observé ». Une photo renvoie à son observation. Si la cible est un désordre sans géométrie, la photo est explicitement non localisable (dictionnaire v0.7.0, p. 28 et 61). La navigation vers le tronçon de ce désordre reste une action distincte. Proposer un choix si plusieurs relations apportent plusieurs destinations. Une absence ou une révocation de localisation laisse la fiche non spatiale consultable selon ses droits.
- **Commune et sélection.** Sélectionner une commune par INSEE ou clic sur le contour. Appliquer une intersection à la géométrie effective de la couche. Un objet traversant une limite peut relever de deux sélections. Afficher séparément les résultats sans localisation dans Base lorsqu’aucun filtre spatial ne s’applique. Lier Carte et Base par famille et ID, préserver le focus, le défilement et l’option de synchronisation.
- **Dessin et volume.** Les surfaces et les limites passent derrière lignes, points et sélection. Conserver les préférences et gestes de zoom. Charger une petite liste de libellés en bloc si bornée. Interroger les couches activées par emprise, différer le détail au clic, abandonner les réponses d’une ancienne emprise/session. Transformer l’enveloppe vers 3950 avant le prédicat, puis la géométrie retournée vers 4326. Au dépassement du plafond, proposer le zoom ou la page suivante avec un indicateur de résultat partiel. Une simplification éventuelle en CRS métrique reste limitée à l’affichage et demande une recette de fidélité.

## Témoins et arbitrages

Les conventions Leaflet viennent de `map-layer-controls.js`, `leaflet-layer-order.js`, `map-feature-store.js`, `heritage-panel.js` et `heritage-selection-sync.js` sous `webapp/frontend/js/`. Le QGZ apporte ses règles de rive, de qualification et de statut ainsi que ses styles pour les familles nouvelles. Les formulaires relationnels QGIS filtrés sur un site couvrent uniquement ce cas. Le web doit accepter les cinq parents des enfants terrestres.

Faire valider les quatre entrées initiales, la représentation des états non conformes, la couleur des prestations, la distinction visuelle entre les deux sortes d’ouvrages et l’urgence des désordres. Témoins existants à porter avec les futures couches : `webapp/tests/test_map_ui_contract.py`, `webapp/tests/test_heritage_selection_sync.py`, `tests/e2e/map-ui-adjustments.spec.js`, `tests/e2e/interface-coordination.spec.js` et `plugin/tests/test_project_generation.py`. Le présent lot vérifie les données et les composants existants. La recette du rendu adapté attend la validation de ces choix.
