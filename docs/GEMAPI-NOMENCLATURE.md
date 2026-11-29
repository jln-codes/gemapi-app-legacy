# Nomenclature et mise à jour d’une installation

Le projet et sa distribution Python générale s’appellent `gemapi-dev`. Les packages importables sont `gemapi_dev` pour les composants généraux et `gemapi_webapp` pour le backend distribué sous `gemapi-webapp`. Le point d’entrée ASGI est `gemapi_webapp.app:app`. Installer les deux wheels de la même révision dans un environnement propre ou remplacer l’image applicative. L’identité affichée reste gemapi.dev.

## Mise à jour de la configuration

1. Conserver le nom de projet Compose, l’origine publique (protocole, hôte et port), la destination PostgreSQL, le schéma, la génération des données et les chemins hôtes des médias. Relever les montages des services et leurs volumes existants avant la mise à jour. Une sauvegarde associant base et médias reste la procédure d’exploitation.
2. Dans un fichier d’exploitation contenant une ancienne variable spécifique au produit, remplacer le préfixe `DIGUES_` par `GEMAPI_` sur le **nom** de la variable, en conservant sa valeur privée. Examiner notamment les suffixes `ENVIRONMENT`, `HELP_ROOT` et `REPOSITORY_ROOT`. Si les deux noms figurent déjà dans le fichier, résoudre la différence avant de relancer le service. Les paramètres libpq, fournisseurs et identifiants d’authentification gardent leurs noms.
3. Pour un Compose personnalisé, mettre à jour les chemins sources des montages du catalogue et des produits cartographiques vers `webapp/backend/gemapi_webapp/`. Le rendu monte désormais le même volume de cache sous `/var/cache/gemapi/basemaps`. Conserver la source effective du montage. Le volume média reste monté sous `/var/lib/gemapi/media`. Comparer les sources rendues avec les montages relevés avant le remplacement des images. Ne jamais utiliser `down -v` pour cette mise à jour.
4. Mettre à jour ensemble les images de l’application et du moteur cartographique, puis rouvrir les onglets Carte et Base sur leur origine habituelle. La coordination entre pages d’une même version utilise les nouveaux noms de canaux et d’événements. Les sessions PostgreSQL volatiles nécessitent une reconnexion après remplacement du backend.
5. Ouvrir un dossier terrain déjà préparé avec son code personnel, contrôler les originaux et les opérations en attente avant toute synchronisation. Le coffre conserve son nom physique, son contexte chiffré et sa génération. Les cookies, les codes et les noms de fichiers photographiques conservés dans le SQL ne sont pas réécrits.

## Stockage sur un appareil

Les préférences de sélection, d’ouverture dans un autre onglet et de suivi GPS, l’identifiant client et la mémoire de conversation reprennent la valeur antérieure à la première lecture. Une valeur déjà enregistrée sous le nouveau nom prévaut. En cas de quota plein, la lecture de la valeur antérieure reste possible. Un suffixe de contexte est conservé à l’identique.

Pour les fonds préparés, les brouillons GPS historiques et la projection locale historique sans contexte, l’application conserve la base IndexedDB déjà présente. Les paquets conservent le préfixe de cache associé à leur base physique. Sur un navigateur proposant l’énumération IndexedDB, une installation neuve crée les stockages avec les nouveaux noms. Si les deux générations existent, l’application conserve les deux et signale le conflit. Sur un navigateur sans énumération, elle utilise le nom historique. Le coffre terrain personnel utilise déjà la nomenclature GEMAPI. Le Service Worker met à jour son shell public selon son identifiant de build.

Le plugin QGIS garde son répertoire installé `gemapi_app`, ses paramètres QGIS et les identifiants de relations du QGZ. Les noms des digues, de leurs repères et des objets PostgreSQL sont ceux du modèle métier. Les références au donneur et les mentions de licence restent attachées aux sources.

Le discriminant persistant du corpus documentaire historique est conservé. Les documents déjà indexés et leurs fragments gardent leurs identifiants SQL.
