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
