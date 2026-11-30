# Installer la démonstration GEMAPI

Le modèle métier définit les tables, les relations et les permissions communes à toutes les installations. L’installation de démonstration charge le jeu de données de démonstration et configure son compte public. Chaque installation de production utilise le même code et le même modèle avec sa propre base ou son schéma dédié, ses comptes et ses données.

## Installation locale sous Ubuntu ou WSL2

Depuis un clone neuf, avec Docker Compose opérationnel pour votre compte et PostgreSQL 16+ et PostGIS 3.3+ installés via les paquets Ubuntu, lancer :

```bash
bash scripts/install-demo.sh
```

Le script inventorie les clusters avec `pg_lsclusters`, identifie Docker Desktop et WSL2 et teste le transport depuis l’image avec l’utilisateur de la webapp. Si plusieurs clusters actifs conviennent, préciser par exemple `--cluster 16/main`. Il présente l’opération à autoriser. Pour une exécution administrée sans question, `--approve-local` vaut accord explicite. L’accès système au propriétaire d’un cluster Ubuntu utilise sudo si nécessaire. Le compte de démonstration reçoit le profil métier Gestion du patrimoine.

- **Socket Unix.** Si le répertoire de sockets peut être monté en lecture seule et que le conteneur atteint le serveur, l’installation utilise le cluster sélectionné. L’installateur sauvegarde le HBA, ajoute en tête trois règles propres au nouveau login (SCRAM local pour la seule démo, refus des autres connexions), puis demande une relecture à PostgreSQL. Le fichier original est sauvegardé avant remplacement atomique. Les clients en cours gardent leurs connexions. Le certificat du cluster peut garder le nom du poste. L’administration passe par le compte système propriétaire et son accès local au rôle DBA.
- **TCP.** L’option `--private-cluster` sélectionne directement une instance dédiée, y compris sur un poste dont les binaires PostgreSQL et PostGIS sont installés sans cluster actif. Si le montage est indisponible, une sonde mesure le trajet réel via `host.docker.internal`. L’installation utilise alors les binaires PostgreSQL du poste pour créer un cluster natif dédié dans `.gemapi-demo/native/`, sous le compte qui lance l’installation. Son serveur écoute sur l’adresse observée et son HBA limite le login à la source Docker qualifiée. Le certificat serveur porte le SAN `host.docker.internal`. La CA publique est montée dans le conteneur et la clé de signature temporaire est supprimée après émission. Le certificat serveur est valable 825 jours. Son renouvellement et la rotation de la CA relèvent de la maintenance du cluster privé. La clé serveur reste dans le répertoire PostgreSQL privé. Le serveur dédié utilise les mêmes images applicatives que le parcours socket. Le compte système propriétaire peut administrer sa propre instance par peer.
- Si un fichier `.env` existe déjà, le parcours local utilise `.env.demo`. Si le port 8080 est pris, il choisit un port libre et affiche l’origine à ouvrir. Les noms, le port, le transport et les UUID sont conservés pour les démarrages suivants.

Après un redémarrage du poste, `bash scripts/install-demo.sh --start-local` démarre le cluster privé TCP si nécessaire et la pile Compose existante. Sur socket, le cluster Ubuntu sélectionné doit être actif. La commande ordinaire Compose convient lorsque PostgreSQL est déjà démarré. Si le shell exporte déjà un hôte DBA distant dans `PGHOST`, passer `--local` pour sélectionner le poste.

### Retour arrière de la préparation locale

```bash
bash scripts/install-demo.sh --rollback-local
```

Le retour arrière vérifie la provenance du cluster et du login, désactive le compte public, ferme ses sessions sur la démo et restaure le HBA à partir de `.gemapi-demo/pg_hba.conf.before`. Il refuse d’écraser une modification intervenue depuis l’installation. Dans ce cas le DBA rapproche le HBA courant et la sauvegarde. Sur le parcours TCP, le cluster privé est ensuite arrêté. La base, les rôles dédiés, les médias et la configuration restent disponibles pour récupération. Pour arrêter aussi les conteneurs, utiliser `docker compose down` avec le fichier d’environnement de l’installation. Le répertoire privé fait partie de la sauvegarde du déploiement.

## Serveur distant ou institutionnel préparé par le DBA

Depuis un clone de la branche `development`, utiliser Docker avec Compose v2, Python 3.11+ et le client `psql` 16+. Préparer un PostgreSQL 16+ accessible en TCP depuis Docker, avec les fichiers d’extension PostGIS 3.3+ installés sur le serveur. Le serveur peut fonctionner sur l’hôte, dans un autre conteneur, ou sur une machine distante. Il reste indépendant des services `app`, `basemap` et `caddy`.

## Préparation autorisée par le DBA

1. Activer TLS sur PostgreSQL. Le certificat doit couvrir le nom DNS ou l’adresse IP utilisés depuis Docker. Avec Docker Desktop sous WSL2, le nom par défaut est `host.docker.internal`. Si ce nom ne figure pas dans le certificat, fournir un endpoint accessible qui figure dans ses SAN ou faire émettre un certificat adapté. Pour une CA privée, transmettre uniquement sa chaîne publique PEM avec `--ca`. L’installateur monte cette chaîne en lecture seule dans l’image standard. Sans `--ca`, le conteneur utilise son magasin de CA système.
2. Autoriser l’adresse source effectivement vue par PostgreSQL depuis Docker. Régler `listen_addresses` et le pare-feu selon le réseau du poste, puis placer les entrées suivantes avant toute règle susceptible de correspondre au login public. Remplacer `192.0.2.25/32` par la source autorisée. Répéter la première ligne si plusieurs sous-réseaux autorisés sont nécessaires. Recharger PostgreSQL via le mécanisme DBA et vérifier que le rechargement réussit.

   ```text
   hostssl gemapi_demo_montagny gemapi_demo_montagny_web 192.0.2.25/32 scram-sha-256
   host    all                  gemapi_demo_montagny_web all           reject
   local   all                  gemapi_demo_montagny_web               reject
   ```

   Le préremplissage rend ce mot de passe accessible aux visiteurs. Les deux refus limitent l’utilisation du login à la base de démonstration en TLS, même si d’autres bases accordent `CONNECT` à `PUBLIC`. Une base nommée avec `--database gemapi_demo_autre` utilise le login `gemapi_demo_autre_web` dans ces règles.
3. Fournir à la commande une session DBA autorisée à créer la base, les rôles dédiés et PostGIS, et à vérifier le HBA. L’installateur vérifie l’accès superutilisateur PostgreSQL. Utiliser un socket Unix d’administration accessible au compte qui lance Docker, ou une connexion TCP DBA en TLS vérifié et SCRAM. La connexion DBA utilise `PGHOST` (défaut `/var/run/postgresql`), `PGPORT`, `PGUSER` (défaut `postgres`), `PGSSLROOTCERT` si nécessaire et `PGPASSFILE` ou le fichier libpq `~/.pgpass` en mode 0600. `--maintenance-db` désigne la base de maintenance (défaut `postgres`). L’accès DBA et l’endpoint vus depuis Docker se configurent indépendamment.

## Installer et ouvrir l’application

Dans un clone neuf, avec un socket DBA autorisé et une CA privée :

```bash
git switch development
PGUSER=postgres bash scripts/install-demo.sh --prepared --ca /chemin/ca-postgresql.pem
```

Passer `--db-host` et `--db-port` si Docker doit joindre un autre endpoint. Si une pile occupe déjà le port 8080, choisir `--web-port 8081`. Si le clone possède déjà un `.env`, choisir `--env-file .env.demo` pour conserver ce fichier et créer une configuration séparée. Chaque installation utilise un projet Compose dédié au nom de la base et à l’identité de l’instance, avec ses propres volumes.

L’installateur réserve une base issue de `template0` et lui retire les accès par défaut de `PUBLIC`. Il crée PostGIS, charge le modèle v0.7.0 en Lambert-93 et importe le jeu complet avec le chargeur versionné. Les groupes `<base>_consultation`, `<base>_prestations` et `<base>_patrimoine` reçoivent les permissions du modèle commun. Le compte prérempli hérite des écritures métier du groupe `<base>_patrimoine`. PostgreSQL contrôle les opérations de chaque session. L’URL PostgreSQL du conteneur contient la destination et les paramètres TLS. La connexion web utilise les identifiants individuels, dont le mot de passe public généré pour ce compte.

Le script vérifie la connexion individuelle depuis l’image applicative, compare les références SQL aux JPEG livrés et installe les photos dans le volume média. Il démarre les trois services et vérifie la vivacité HTTP, le préremplissage, l’ouverture d’une session, une lecture métier et un JPEG protégé. Après réussite, il publie le fichier privé `.env` ou `.env.demo` avec les UUID d’instance et de génération PWA. Ouvrir l’origine locale affichée pour voir le formulaire prérempli.

## Redémarrer, mettre à jour ou reprendre

Les commandes courantes utilisent la configuration publiée et les volumes existants.

```bash
docker compose up -d --build
# Avec la configuration séparée
docker compose --env-file .env.demo up -d --build
```

Conserver ensemble la sauvegarde SQL, le volume média, le fichier d’environnement et `.gemapi-demo/`. Pour la conduite d’une mise à jour, voir [les étapes de mise à jour](GEMAPI-NOMENCLATURE.md).

- Si la connexion Docker échoue, vérifier depuis ce réseau la résolution du nom, le port, le SAN du certificat, la CA et l’adresse source enregistrée par PostgreSQL. Relancer la même commande après correction. La reprise reconnaît le marqueur SQL, garde les UUID et complète les copies JPEG manquantes pendant l’installation.
- Après une installation réussie, le même appel vérifie la base, les JPEG existants et les services actifs. Redémarrer la pile avec Compose si elle est arrêtée. Un JPEG homonyme différent, une cible SQL inconnue ou une modification du fichier privé engendrent un refus explicite. Les opérations ordinaires via Compose utilisent le fichier privé tel que configuré par l’opérateur.
- `CREATE DATABASE` s’exécute hors transaction. Une interruption entre la demande de création et l’enregistrement du marqueur demande une vérification DBA. Le script conserve la cible et l’état de reprise. Si une base ou des rôles homonymes appartiennent à un autre déploiement, choisir une nouvelle destination dans un clone distinct.
- Le mécanisme est prévu pour une démonstration locale. L’origine HTTP est liée à la boucle locale. L’exposition publique et les mises à niveau SQL relèvent de leurs procédures d’exploitation.

Les recettes `bash tests/model/qualify_local_deploy.sh socket` et `bash tests/model/qualify_local_deploy.sh tcp` installent la démonstration GEMAPI avec un client déjà connecté à une base tierce. Elles contrôlent ses droits, sa session et ses données jusqu’au retour arrière.

Le test `python3 tests/model/test_install_demo.py` construit son propre cluster avec TLS, qualifie SCRAM, les effectifs du jeu de données de démonstration, la réexécution et l’isolation d’une base tierce témoin. Il vérifie que le compte prérempli peut créer, modifier et supprimer un système d’endiguement et contrôle l’absence de privilèges d’administration. La recette Docker et les résultats propres au poste sont consignés dans `audits/`. La [reconstruction de référence](../demo/README.md) reste disponible pour les installations SQL locales et QGIS.
