# Installer la démonstration GEMAPI

Préparer Docker Compose, Python 3.11+, PostgreSQL 16+ et PostGIS 3.3+ sur Ubuntu ou WSL2 amd64. Vérifier l’empreinte de l’archive avec `sha256sum -c`, puis la décompresser dans un répertoire permanent. Le fichier `.env.example` indique les réglages de services facultatifs.

```bash
bash scripts/install-demo.sh
```

Ouvrir l’adresse indiquée à la fin de l’installation. Depuis le répertoire installé, utiliser `docker compose stop` pour arrêter les services et `bash scripts/install-demo.sh --start-local` pour les redémarrer. Pour une installation utilisant `.env.demo`, ajouter `--env-file .env.demo` à la commande Compose.

## Mise à jour

1. Vérifier l’empreinte du nouveau kit et le décompresser dans un autre répertoire.
2. Depuis le nouveau kit, exécuter `bash scripts/install-demo.sh --update-kit /chemin/de/linstallation`.
3. Revenir dans le répertoire de l’installation et exécuter `bash scripts/install-demo.sh`.

Le remplacement préserve le fichier opérateur, les données, les volumes, les comptes et les identifiants. Il vérifie la compatibilité des fichiers SQL et du jeu de référence. En cas d’interruption du remplacement, relancer la même commande depuis le même kit. Pour revenir à une révision compatible, utiliser son archive avec la même procédure.

`bash scripts/install-demo.sh --reset-demo` restaure le jeu de référence après confirmation et efface les données et médias ajoutés. [Guide complet](https://github.com/jln-codes/gemapi-app/blob/main/docs/GEMAPI-DEPLOY.md)

## Reconstruire explicitement une démonstration v0.7.0 en v0.8.0

Extraire le nouveau kit vérifié dans un répertoire neuf. Conserver l’ancien kit, la base, les médias, les fichiers privés et, en HTTPS, les volumes TLS. La mise à jour ordinaire refuse le changement de modèle. Le reset d’un kit recharge sa propre version du modèle.

Depuis le répertoire du nouveau kit, reprendre les réglages de services de la démonstration. La récupération enregistre une copie privée du fichier source. Comparer les réglages opérateur à partir de cette sauvegarde, y compris les personnalisations du déploiement. Garder la même origine, le même port et le même nom de base sur un **nouveau cluster dédié** pour conserver le login de démonstration et ses préférences navigateur. La nouvelle installation attribue sa propre identité et sa propre génération terrain.

```sh
ancien=/chemin/absolu/kit-v070
bash scripts/install-demo.sh --recover-env "$ancien/.env" --prepare-env-only
(cd "$ancien" && docker compose stop)
# Poste local, nouveau cluster privé et même port que l’ancienne démo
bash scripts/install-demo.sh --private-cluster --database gemapi_demo_montagny --web-port 8080
```

Pour une démonstration publique, préparer au préalable un second cluster Ubuntu/PostGIS avec accès sur socket. Relever le nom du projet TLS dans la configuration privée de l’ancien kit. Depuis le nouveau répertoire, remplacer la dernière commande par les commandes suivantes. Utiliser les noms effectifs de l’installation validée. Les deux volumes existants sont déclarés externes. Le nom de domaine et le certificat restent associés au même état Caddy.

```sh
projet_tls=$(cd "$ancien" && docker compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["volumes"]["caddy-data"]["name"].removesuffix("_caddy-data"))')
docker volume inspect "${projet_tls}_caddy-data" "${projet_tls}_caddy-config" >/dev/null
bash scripts/install-demo.sh --cluster 16/demo080 --database gemapi_demo_montagny \
  --public-origin https://gemapi.dev --tls-project "$projet_tls"
```

Vérifier la connexion, les 100 désordres, les photos et l’accès Carte/Base. Préparer un nouveau dossier terrain. Un dossier de l’ancienne génération peut conserver des intentions locales qui demandent un rapprochement. Pour revenir à la démonstration précédente pendant la recette, arrêter le nouveau projet puis relancer l’ancien depuis son répertoire. Conserver les volumes TLS partagés pendant toute la durée de cette procédure.

## VPS dédié à gemapi.dev

Après publication de la révision qualifiée pour HTTPS, utiliser son SHA complet dans la commande suivante. Sur le VPS Ubuntu amd64 préparé, travailler comme propriétaire de `/opt/gemapi-app/.env`, avec accès à Docker et sudo. Le kit s’extrait aux côtés du fichier privé déjà préparé en mode 0600. Les deux images applicatives sont téléchargées par digest.

```bash
(
  set -eu
  read -rp "SHA complet de la publication HTTPS validée : " revision
  [[ "$revision" =~ ^[0-9a-f]{40}$ ]]
  cd "$(mktemp -d)"
  archive="gemapi-demo-$revision.tar.gz"
  url="https://github.com/jln-codes/gemapi-app/releases/download/dist-$revision"
  curl -fSLO "$url/$archive"
  curl -fSLO "$url/$archive.sha256"
  sha256sum -c "$archive.sha256"
  test -f /opt/gemapi-app/.env
  test ! -e /opt/gemapi-app/gemapi-distribution.json
  tar --keep-old-files -xzf "$archive" --strip-components=1 -C /opt/gemapi-app
)
```

Vérifier que le domaine nu pointe vers le VPS, que tout enregistrement AAAA publié le rejoint aussi et que TCP 80/443 sont disponibles pour Caddy. Le cluster natif doit écouter sur socket Unix ou boucle locale. Identifier son nom avec `pg_lsclusters`. Pour le cluster Ubuntu standard `16/main`, ordonner le démarrage de Docker après PostgreSQL afin que la vérification SCRAM du compte public réussisse dès le lancement de la webapp.

```bash
sudo install -d /etc/systemd/system/docker.service.d
printf '[Unit]\nWants=postgresql@16-main.service\nAfter=postgresql@16-main.service\n' |
  sudo tee /etc/systemd/system/docker.service.d/gemapi-postgres.conf >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable --now docker postgresql
cd /opt/gemapi-app
bash scripts/install-demo.sh --cluster 16/main --public-origin https://gemapi.dev
```

Confirmer la préparation du cluster affiché. L’installateur crée la démo, vérifie le certificat, la connexion, la lecture Carte et un JPEG protégé. Ouvrir https://gemapi.dev et se connecter avec le compte prérempli. Caddy est le seul service publié. Il gère le certificat du seul domaine configuré et redirige son HTTP vers HTTPS. Son état réside dans les volumes nommés du projet `caddy-data` et `caddy-config`. [HTTPS automatique de Caddy](https://caddyserver.com/docs/automatic-https/)

Après un redémarrage du VPS, vérifier `systemctl is-active postgresql@16-main docker`, `docker compose ps` depuis le répertoire permanent et `curl -fsS https://gemapi.dev/api/health`. Les trois services ont la politique `unless-stopped`. Un arrêt volontaire de la pile demande une relance explicite.

Pour mettre à jour ou revenir à un kit **compatible avec le mode public**, suivre la procédure de mise à jour ci-dessus sur le même chemin. Le kit antérieur à DEPLOY-PUBLIC-01 prend en charge les installations locales uniquement. Conserver ensemble la sauvegarde PostgreSQL, les médias, le fichier privé, le répertoire `.gemapi-demo` et les volumes TLS du projet. Les options de remise à zéro de la démo et de retrait des droits PostgreSQL ont des effets distincts du retour à une version applicative.

## Ouvrir la démonstration dans QGIS Desktop

Dans la webapp, ouvrir **Base → Outils → Télécharger le projet et l’extension QGIS (.zip)**. Décompresser le ZIP puis installer l’extension depuis son ZIP intérieur. Sur la démo, le projet utilise le service privé `gemapi_demo`. En production, utiliser l’alias propre à l’instance communiqué par l’administrateur. [Remise de l’accès individuel](GEMAPI-DEPLOY-PRODUCTION-01.md)

Les kits de format 2 contiennent `qgis/gemapi-app.zip` et `qgis/prestations_demo.qgz`. L’image web de la même révision les sert aussi depuis `/static/qgis/gemapi-app.zip` et `/static/qgis/prestations_demo.qgz`. Dans un clone, `python3 plugin/tools/build_plugin.py --distribution build/qgis` produit le même couple. Le kit publié à `432be54` précède cette distribution intégrée.

1. Depuis le répertoire de la démo installée, l’administrateur exécute `python3 scripts/prepare_qgis_demo.py alice --port-tunnel 55432`, en remplaçant `alice` par un identifiant personnel. La commande affiche le chemin du fichier libpq privé et le port PostgreSQL de cette installation. Le profil par défaut est Patrimoine. Les options `--profil consultation` et `--profil prestations` permettent de choisir un autre profil lors de la création. Une exécution identique reprend le service existant.
2. Transférer à cette personne le seul fichier `.conf` indiqué par un canal privé, par exemple SCP via son accès SSH autorisé. Le fichier contient son mot de passe. Le placer dans un dossier Windows personnel à accès restreint. Le compte public utilisé par le navigateur conserve sa règle HBA dédiée.
3. Dans un premier PowerShell, ouvrir le tunnel ci-dessous. Remplacer `5433` par le port affiché et conserver cette fenêtre ouverte pendant la session. Pour une base installée sur le poste, omettre `--port-tunnel` à l’émission du service et se connecter au port local indiqué. Le service utilise SCRAM via libpq 16 ou ultérieur.
4. Installer le ZIP dans **Extensions → Installer/Gérer les extensions → Installer depuis un ZIP**. Déposer le QGZ sur le poste. Pour les photos fictives du kit, copier le dossier `demo/photos` à côté du QGZ. Chaque clé `photos/…` désigne un fichier au même emplacement relatif. Un tunnel PostgreSQL transporte les lignes SQL. L’accès aux octets des médias externes dépend des fichiers accessibles au poste.
5. Fermer les instances QGIS du profil puis lancer QGIS depuis un second PowerShell avec le service personnel. Adapter le chemin de QGIS au poste. Le projet utilise le service `gemapi_demo`, le schéma `gemapi` et le SCR de la démo.

```powershell
ssh -N -T -o ExitOnForwardFailure=yes -o StrictHostKeyChecking=yes -L 127.0.0.1:55432:127.0.0.1:5433 gemapi-vps
```

```powershell
$env:PGSERVICEFILE = "$env:LOCALAPPDATA\GEMAPI\alice.conf"
& "C:\Program Files\QGIS 3.44.13\bin\qgis-ltr-bin.exe" --project "$env:USERPROFILE\Documents\GEMAPI\prestations_demo.qgz"
```

Pour suspendre un accès individuel, le DBA peut appliquer `ALTER ROLE nom_du_login NOLOGIN` et fermer ses sessions si nécessaire. Pour reprendre après une perte réseau, rétablir le tunnel et rouvrir le projet. Les opérations d’édition dont le résultat est incertain demandent une relecture avant répétition.

### Pluviométrie Infoclimat

Renseigner `INFOCLIMAT_API_KEY` dans le fichier privé et déclarer auprès du fournisseur la sortie IPv4 du serveur. L’application interroge le catalogue national au plus une fois par semaine. Carte sélectionne les stations à distance du bassin, ou du territoire administratif en l’absence de bassin. `INFOCLIMAT_MARGIN_KM` vaut 10 km et `INFOCLIMAT_BATCH_SIZE` vaut 26 par défaut (plages 0–1 000 km et 1–250 stations). `INFOCLIMAT_LICENSES` accepte une liste de codes séparés par des virgules. 0 désigne la Licence Ouverte, 1 CC BY, 2 CC BY NC. Le défaut autorise 0 et 1. Le mode de démonstration non commerciale ajoute 2. Déclarer explicitement les licences compatibles avec l’usage de l’instance.

À 02:00 UTC, le serveur relit le territoire puis actualise les journées closes. La démonstration utilise son login public individuel. En production, la tâche autonome requiert une identité de lecture explicite dans DATABASE_URL, admise dans le groupe de consultation et non propriétaire. Avec une destination sans identité technique, ou après une échéance manquée, la première consultation autorisée assure le rattrapage. Les appels suivants et les redémarrages réutilisent l’état persistant. L’amorçage groupe 16 dates en 7 + 7 + 2. L’actualisation relit la veille, une journée de recouvrement et le minuit terminal. Les jours sautés sont rattrapés dans la limite de la fenêtre utile. Les cumuls de 1, 3, 7 et 15 jours additionnent les heures terminales distinctes, de 01:00 au minuit suivant. Le minimum de 80 % autorise l’affichage d’un cumul partiel identifié, sans extrapolation.

Le volume Compose `environment-cache` contient le SQLite régénérable de l’instance. Les mesures sont conservées 30 jours glissants lors des accès. Les acquisitions sont sérialisées et espacées d’au moins cinq secondes. Un échec conserve le dernier lot validé. La temporisation et le blocage sur refus d’authentification survivent au redémarrage. Vérifier la clé et la sortie IP, puis faire tourner la clé en cas de refus durable. Le cache est indépendant des médias et de PostgreSQL. Pour le reconstruire lors d’une maintenance autorisée, arrêter le service app, remplacer exclusivement son volume de cache puis redémarrer. Cela provoquera un nouvel amorçage au prochain usage. Préserver ce volume lors d’une reconstruction ordinaire de l’image.

Dans la légende de Carte, activer **Pluviomètres Infoclimat** puis choisir 1, 3, 7 ou 15 jours. La goutte bleue indique une station admissible pour cette durée. Une goutte évidée signale une couverture insuffisante ou absente. La fenêtre de station donne les bornes UTC, les heures disponibles, l’attribution et la date d’acquisition. Le mode terrain connecté utilise la même lecture authentifiée. Hors connexion, la vue ouverte indique l’état réseau ; les observations ne font pas partie du dossier privé préparé sur l’appareil.

**Surface de pluie – Thiessen.** Chaque site admissible possède la zone plus proche de ce site que des autres, découpée aux limites du territoire en Lambert-93. Les stations périphériques participent même si le masque les recouvre. Deux positions distinctes sont nécessaires. À coordonnées identiques, les stations restent identifiées individuellement. La valeur de cette position est la moyenne arithmétique déterministe de leurs cumuls admissibles, avec une seule contribution spatiale et mention de toute observation incomplète. Les zones de source partielle sont bordées de tirets.

La classification des valeurs strictement positives utilise jusqu’à six classes de quantiles avec seuils arrondis. Une étendue inférieure ou égale à 0,2 mm ou à 2 % du maximum garde une seule classe. La palette va du bleu pâle au bleu profond. Le zéro mesuré est transparent, l’absence de données grisée. Le survol identifie la source de chaque polygone. Les représentations sont conservées compressées dans le volume SQLite, avec une empreinte du contour, du jour, de la durée, des sources qualifiées, des paramètres et de la version de calcul. Cette empreinte permet de les relire après redémarrage.

**IDW · interpolation.** Le sélecteur remplace les cellules de Thiessen par une estimation pondérée par l’inverse du carré de la distance à chaque position admissible. À distance nulle, la valeur est celle de cette position. Trois positions non alignées sont nécessaires. La grille en mètres utilise le maximum du tiers de la distance médiane au plus proche voisin, du tiers de la racine carrée de la surface par site et du côté maximal de l’emprise divisé par 48. Le pas est arrondi au mètre supérieur, pour au plus 48 × 48 cellules. Chaque cellule est découpée au contour et évaluée au centre, ou en un point intérieur si le centre tombe hors du territoire. Le survol signale une extrapolation hors de l’enveloppe des stations. Si un site contributif présente un cumul partiel, toute la surface IDW le signale. Les deux méthodes partagent la classification des valeurs aux mêmes sites. Les stations ponctuelles restent indépendantes.

## RELEASE-02 sur le cluster public existant

Le kit inclut un parcours spécifique à l’archive publique b2c9146. Depuis le kit vérifié, `python3 scripts/release_02.py preparer ANCIEN NOUVEAU` vérifie les fichiers distribués et l’identité SQL, récupère les deux images et prépare une copie de l’installation dans un répertoire neuf et privé. Les fichiers opérateur, le nom du projet Compose et la configuration PostgreSQL sont repris. Seule la génération terrain change dans le fichier .env.

Arrêter les services, sauvegarder la base et conserver l’ancien répertoire. Placer la copie préparée au chemin d’exploitation habituel. Depuis cette copie, `python3 scripts/release_02.py reconstruire --confirmer-base gemapi_demo_montagny` réserve l’accès à la base pendant la transaction, archive le schéma v0.7.0 sous le nom release02_demo_v070, ferme son accès aux comptes de démonstration et installe le modèle v0.8.0 et son jeu de référence. Fermer au préalable les connexions QGIS. Les rôles, le cluster et les volumes sont conservés. Lancer ensuite `bash scripts/install-demo.sh` pour contrôler les médias et démarrer les images. Pour revenir en arrière, arrêter la pile, appeler `python3 scripts/release_02.py retablir --confirmer-base gemapi_demo_montagny` depuis la copie v0.8.0, remettre l’ancien répertoire au chemin habituel puis relancer son installateur. Le schéma v0.8.0 mis de côté reste accessible au DBA. Conserver les sauvegardes privées pendant la validation.
