"""Installer explicitement la démonstration GEMAPI sur PostgreSQL indépendant."""
import argparse
import base64
import fcntl
import hashlib
import hmac
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
import ssl
import subprocess
import sys
from uuid import UUID, uuid4

import local_postgres as local_pg
from demo_runtime import photo_files, verify_http

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".gemapi-demo"
PHOTOS = ROOT / "demo/photos"
sys.path.insert(0, str(ROOT / "demo/data"))
from import_demo import demo, execute, literal
from install import identifier, permissions, transaction


def publish(path, content, mode=0o600):
    local_pg.persist(path, content, mode=mode, staging=PRIVATE)


def ca_bundle(path):
    data = Path(path).read_bytes()
    certificates = rb"-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\s]+-----END CERTIFICATE-----"
    if re.sub(certificates, b"", data).strip():
        raise ValueError("Le fichier CA doit contenir exclusivement des certificats PEM publics.")
    ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT).load_verify_locations(cadata=data.decode("ascii"))
    return data


def load_settings(args):
    path = PRIVATE / "installation.json"
    if path.exists():
        settings = json.loads(path.read_text())
        for name, value in vars(args).items():
            if name != "ca" and value is not None and settings[name] != value:
                raise ValueError(f"Le réglage {name} diffère de celui de l’installation existante.")
        if args.ca and ca_bundle(args.ca) != (PRIVATE / "ca.pem").read_bytes():
            raise ValueError("La CA diffère de celle de l’installation existante.")
    else:
        settings = {
            "database": "gemapi_demo_montagny", "db_host": "host.docker.internal",
            "db_port": 5432, "web_port": 8080, "env_file": ".env",
            "maintenance_db": "postgres",
        }
        settings.update((key, value) for key, value in vars(args).items() if key != "ca" and value is not None)
        if os.path.lexists(ROOT / settings["env_file"]):
            raise ValueError("Configuration existante conservée. Pour une installation séparée, utiliser --env-file .env.demo.")
        if not re.fullmatch(r"gemapi_demo_[a-z0-9_]{1,32}", settings["database"]):
            raise ValueError("Utiliser un nom de base dédié commençant par gemapi_demo_.")
        if not re.fullmatch(r"[a-zA-Z0-9_.:-]+", settings["db_host"]):
            raise ValueError("Utiliser un nom TLS ou une adresse IP unique pour PostgreSQL.")
        if not re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_]{0,62}", settings["maintenance_db"]) or (
            settings["maintenance_db"] == settings["database"]
        ):
            raise ValueError("Fournir le nom d’une base de maintenance distincte.")
        ca = ca_bundle(args.ca) if args.ca else None
        if ca is not None and not (PRIVATE / "ca.pem").exists():
            publish(PRIVATE / "ca.pem", ca, mode=0o644)
        if ca != ((PRIVATE / "ca.pem").read_bytes() if (PRIVATE / "ca.pem").exists() else None):
            raise ValueError("Reprendre l’installation avec le même fichier CA.")
        settings.update(instance=str(uuid4()), epoch=str(uuid4()), password=secrets.token_urlsafe(24),
                        ca_hash=hashlib.sha256(ca).hexdigest() if ca else None)
        publish(path, json.dumps(settings).encode())
    if settings["ca_hash"] and hashlib.sha256((PRIVATE / "ca.pem").read_bytes()).hexdigest() != settings["ca_hash"]:
        raise ValueError("Le certificat de confiance copié a changé.")
    return settings


def runtime_config(settings, reader, login, local=None):
    origin = f"http://127.0.0.1:{settings['web_port']}"
    ca = "/run/gemapi-demo/ca.pem" if settings["ca_hash"] else "/etc/ssl/certs/ca-certificates.crt"
    files = "compose.yaml"
    if settings["ca_hash"]:
        files += ":docker/compose.demo-ca.yaml"
    extra = {}
    host = settings["db_host"]
    project = settings["database"].replace("_", "-") + "-" + settings["instance"][:8]
    if local:
        project = local["project"]
        if local["transport"] == "socket":
            files += ":docker/compose.demo-socket.yaml"
            extra["GEMAPI_PG_SOCKET"] = local["socket"]
            host = "/run/gemapi-pg"
        elif not local["desktop"]:
            files += ":docker/compose.demo-gateway.yaml"
    return {
        **extra,
        "COMPOSE_FILE": files,
        "COMPOSE_PROJECT_NAME": project,
        "GEMAPI_PORT": str(settings["web_port"]), "AUTH_ORIGIN": origin,
        "DATABASE_URL": (
            f"host={host} port={settings['db_port']} dbname={settings['database']} "
            f"sslmode=verify-full sslrootcert={ca}"
        ),
        "DATABASE_SCHEMA": "gemapi", "AUTH_READER_GROUP": reader,
        "AUTH_DEPLOYMENT": "demo", "AUTH_DEMO_PREFILL": "1",
        "AUTH_DEMO_LOGIN": login, "AUTH_DEMO_PASSWORD": settings["password"],
        "FIELD_INSTANCE_ID": settings["instance"], "FIELD_DATA_EPOCH": settings["epoch"],
    }


def admin_environment():
    env = {key: value for key, value in os.environ.items() if not key.startswith(("PG", "PSQL"))}
    for key in ("PGHOST", "PGPORT", "PGUSER", "PGPASSFILE", "PGSSLROOTCERT", "PGSSLCERT", "PGSSLKEY"):
        if os.getenv(key):
            env[key] = os.environ[key]
    env.setdefault("PGHOST", "/var/run/postgresql")
    env.setdefault("PGUSER", "postgres")
    env.setdefault("PGPORT", "5432")
    if "," in env["PGHOST"]:
        raise ValueError("PGHOST doit désigner une seule destination d’administration.")
    env.update(PGSSLMODE="verify-full", PGGSSENCMODE="disable", PGCONNECT_TIMEOUT="10",
               PGOPTIONS="-c search_path=pg_catalog,pg_temp -c standard_conforming_strings=on")
    if not env["PGHOST"].startswith("/"):
        env["PGREQUIREAUTH"] = "scram-sha-256"
    return env


def psql(database, statement, env):
    result = subprocess.run(
        ["psql", "-XqAtw", "-v", "ON_ERROR_STOP=1", "--dbname", database],
        input=statement + "\n", text=True, env=env, stdout=subprocess.PIPE, check=True,
    )
    return result.stdout.strip()


def check_hba(query, database, login, *, unix=False):
    rules, pending_changes = json.loads(query("""
        SELECT json_build_array(
            json_agg(json_build_array(type, database, user_name, address, netmask, auth_method)
                     ORDER BY rule_number),
            coalesce(bool_or(error IS NOT NULL OR (pg_stat_file(file_name)).modification > pg_conf_load_time()), true)
        ) FROM pg_hba_file_rules;
    """))
    if pending_changes:
        raise ValueError("Faire relire un pg_hba.conf valide par PostgreSQL avant l’installation.")
    relevant = [rule for rule in rules if any(
        user in (login, "all") or user.startswith(("+", "/", "@")) for user in rule[2]
    )]
    host_deny = ["host", ["all"], [login], "all", None, "reject"]
    local_deny = ["local", ["all"], [login], None, None, "reject"]
    allowed = 0
    for kind, databases, users, _, netmask, auth in relevant:
        if unix:
            if [kind, databases, users, auth] == ["local", [database], [login], "scram-sha-256"]:
                allowed += 1
                continue
            break
        if (kind, databases, users, auth) != ("hostssl", [database], [login], "scram-sha-256"):
            break
        if netmask is None or not int(ipaddress.ip_address(netmask)):
            break
        allowed += 1
    if not allowed or len(relevant) < allowed + 2 or (
        host_deny not in relevant[allowed:allowed + 2] or local_deny not in relevant[allowed:allowed + 2]
    ):
        raise ValueError("Isoler le login public avec les règles HBA documentées pour la base de démonstration, avant les règles générales.")


def scram_verifier(password):
    # Le mot de passe généré est ASCII. Seul le vérificateur transite dans le SQL.
    salt = secrets.token_bytes(16)
    key = hashlib.pbkdf2_hmac("sha256", password.encode("ascii"), salt, 4096)
    client = hmac.digest(key, b"Client Key", "sha256")
    stored, server = hashlib.sha256(client).digest(), hmac.digest(key, b"Server Key", "sha256")
    salt, stored, server = [base64.b64encode(value).decode("ascii") for value in (salt, stored, server)]
    return f"SCRAM-SHA-256$4096:{salt}${stored}:{server}"


def install_sql(settings, groups, login, marker, local=None):
    database = settings["database"]
    db_name = identifier(database)
    env = None if local else admin_environment()

    def query(statement):
        if local:
            return local_pg.sql(local, statement, settings["maintenance_db"])
        return psql(settings["maintenance_db"], statement, env)

    unix = bool(local and local["transport"] == "socket")
    tls_prerequisite = "true" if unix else "current_setting('ssl')::boolean"
    prerequisites = query(f"""
        SELECT current_setting('server_version_num')::int >= 160000
            AND {tls_prerequisite}
            AND current_setting('is_superuser')::boolean
            AND NOT pg_is_in_recovery()
            AND EXISTS (SELECT FROM pg_available_extensions WHERE name='postgis'
              AND string_to_array(substring(default_version FROM '^[0-9]+[.][0-9]+'),'.')::int[]
                  >= ARRAY[3,3]);
    """)
    if prerequisites != "t":
        raise ValueError("PostgreSQL 16+ en écriture, TLS, PostGIS 3.3+ et une session DBA superutilisateur sont requis.")
    initial_marker = marker + ":reserved"
    state = query(
        "SELECT coalesce(shobj_description(oid, 'pg_database'), 'inconnue') "
        f"FROM pg_database WHERE datname={literal(database)};"
    )
    requested = PRIVATE / "database-requested"
    cluster = query("SELECT system_identifier FROM pg_control_system();")
    if requested.exists() and requested.read_text() != cluster:
        raise ValueError("L’administration PostgreSQL vise un autre cluster.")
    if state and (state not in (initial_marker, marker) or not requested.exists()):
        raise ValueError("La base cible existe avec une provenance incompatible. Elle est conservée.")
    if not state:
        if requested.exists():
            raise ValueError("La création a déjà été demandée. Le DBA doit vérifier la cible avant toute reprise.")
        if query("SELECT rolname FROM pg_roles WHERE rolname IN (%s);" %
                 ", ".join(map(literal, (*groups, login)))):
            raise ValueError("Un rôle homonyme existe déjà. Choisir un autre nom de base dédié.")
    if local:
        local_pg.configure_hba(PRIVATE, local, database, marker)
    check_hba(query, database, login, unix=unix)
    if state == marker:
        return
    if not state:
        publish(requested, cluster.encode())
        query(f"CREATE DATABASE {db_name} WITH TEMPLATE template0 ALLOW_CONNECTIONS false;")
        query(f"""
            BEGIN;
            REVOKE ALL ON DATABASE {db_name} FROM PUBLIC;
            COMMENT ON DATABASE {db_name} IS {literal(initial_marker)};
            ALTER DATABASE {db_name} ALLOW_CONNECTIONS true;
            COMMIT;
        """)

    reader, works, asset = map(identifier, groups)
    account = identifier(login)
    keys = ", ".join(literal("photos/" + file.name) for file in photo_files(PHOTOS))
    role_marker = f"COMMENT ON ROLE {account} IS {literal(marker)};" if local else ""
    body = f"""
        SET LOCAL search_path = pg_catalog, pg_temp;
        DO $$ BEGIN
            IF current_database() <> {literal(database)} OR
               (SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname=current_database())
                   IS DISTINCT FROM {literal(initial_marker)}
            THEN RAISE EXCEPTION 'Provenance de la base incompatible'; END IF;
        END $$;
        CREATE EXTENSION postgis WITH SCHEMA public;
        CREATE ROLE {reader} NOLOGIN INHERIT;
        CREATE ROLE {works} NOLOGIN INHERIT;
        CREATE ROLE {asset} NOLOGIN INHERIT;
        GRANT {reader} TO {works};
        GRANT {works} TO {asset};
        CREATE ROLE {account} LOGIN INHERIT PASSWORD {literal(scram_verifier(settings['password']))};
        {role_marker}
        GRANT {asset} TO {account};
        GRANT CONNECT ON DATABASE {db_name} TO {reader};
    """ + demo(database, "gemapi", installation_marker=initial_marker) + permissions("gemapi", groups) + f"""
        DO $$ BEGIN
            IF (SELECT array_agg(path ORDER BY path COLLATE "C") FROM (
                SELECT storage_key AS path FROM gemapi.photos
                UNION SELECT photo_1 FROM gemapi.prestations WHERE photo_1 IS NOT NULL
                UNION SELECT photo_2 FROM gemapi.prestations WHERE photo_2 IS NOT NULL
            ) AS media) IS DISTINCT FROM ARRAY[{keys}]
            THEN RAISE EXCEPTION 'Les références SQL et les JPEG du jeu de données de démonstration diffèrent'; END IF;
        END $$;
        COMMENT ON DATABASE {db_name} IS {literal(marker)};
    """
    if local:
        local_pg.sql(local, transaction(body), database)
    else:
        execute(database, body, env)


def install(args, local=None):
    settings = load_settings(args)
    database = settings["database"]
    groups = tuple(f"{database}_{profile}" for profile in ("consultation", "prestations", "patrimoine"))
    login = f"{database}_web"
    marker = "gemapi:montagny:" + settings["instance"] + ":" + settings["epoch"]
    config = runtime_config(settings, groups[0], login, local)
    env_file = ROOT / settings["env_file"]
    content = ("# Installation locale de la démonstration GEMAPI. Conserver avec les sauvegardes.\n" +
               "".join(f"{key}='{value}'\n" for key, value in config.items())).encode()
    completed = os.path.lexists(env_file)
    if completed and (env_file.is_symlink() or env_file.read_bytes() != content):
        raise ValueError("Configuration privée modifiée ou d’origine inconnue. Elle est conservée.")
    if not completed and settings["env_file"] == ".env.demo" and os.path.lexists(ROOT / ".env"):
        print("Le fichier .env existant est conservé. La démonstration utilise .env.demo.", flush=True)

    compose_env = local_pg.docker_environment(ROOT)
    candidate = PRIVATE / "compose.env"
    if not candidate.exists():
        publish(candidate, content)
    if candidate.read_bytes() != content:
        raise ValueError("La configuration de reprise diffère de l’installation enregistrée.")
    command = ["docker", "compose", "--project-directory", str(ROOT),
               "--env-file", str(env_file if completed else candidate)]

    def compose(*arguments, **kwargs):
        return subprocess.run([*command, *arguments], cwd=ROOT, env=compose_env, check=True, **kwargs)

    compose("config", "--quiet")
    subprocess.run(["docker", "info", "--format", "{{.ServerVersion}}"], check=True)
    if not completed:
        print("Préparation de l’image et installation PostgreSQL explicite.", flush=True)
        compose("build", "app")
        install_sql(settings, groups, login, marker, local)
    print("Vérification du transport, de SCRAM, des droits et des médias depuis Docker.", flush=True)
    sample = compose(
        "run", "--rm", "--no-deps", "-T", "--user", "10001:10001",
        "-v", f"{PHOTOS}:/mnt/montagny:ro",
        "-v", f"{ROOT / 'scripts/demo_runtime.py'}:/mnt/demo-runtime.py:ro",
        "app", "python", "/mnt/demo-runtime.py", "verify" if completed else "seed", marker, groups[2],
        stdout=subprocess.PIPE, text=True,
    )
    sample_id = UUID(sample.stdout.strip())
    if not completed:
        compose("up", "-d", "--build")
    verify_http(config["AUTH_ORIGIN"], {"login": login, "password": settings["password"]}, sample_id)
    if not completed:
        publish(env_file, content)
    print(f"Démonstration vérifiée sur {config['AUTH_ORIGIN']}/. Configuration : {env_file.name}.")


def port(value):
    result = int(value)
    if not 1 <= result <= 65535:
        raise argparse.ArgumentTypeError("Port hors de la plage 1 à 65535")
    return result


def dispatch(options):
    args = argparse.Namespace(**{name: getattr(options, name) for name in (
        "database", "maintenance_db", "db_host", "db_port", "ca", "web_port", "env_file"
    )})
    mode = options.mode
    if options.cluster and mode not in (None, "local"):
        raise ValueError("--cluster sélectionne un serveur dans le parcours local partagé.")
    record = PRIVATE / "local.json"
    existing = PRIVATE / "installation.json"
    if mode == "prepared" and record.exists():
        raise ValueError("Ce clone possède déjà une installation locale.")
    retired = PRIVATE / "rolled-back"
    if retired.exists():
        if mode == "rollback":
            print("Retour arrière déjà effectué.")
            return
        raise ValueError("Cette installation a fait l’objet d’un retour arrière. Base et sauvegardes conservées.")
    if mode in ("rollback", "start"):
        local = json.loads(record.read_text())
        settings = json.loads(existing.read_text())
        if mode == "rollback":
            local_pg.confirm(options.approve_local, "Désactiver le compte de démonstration et restaurer le HBA sauvegardé ?")
            marker = "gemapi:montagny:" + settings["instance"] + ":" + settings["epoch"]
            local_pg.configure_hba(PRIVATE, local, settings["database"], marker, rollback=True)
            if local["transport"] == "tcp":
                subprocess.run([f"/usr/lib/postgresql/{local['version']}/bin/pg_ctl", "-D",
                                PRIVATE / "native/data", "-m", "fast", "-w", "stop"], check=True)
            publish(retired, b"1")
            print("Configuration restaurée. Base et médias conservés.")
        else:
            deployed = ROOT / settings["env_file"]
            if deployed.is_symlink() or deployed.read_bytes() != (PRIVATE / "compose.env").read_bytes():
                raise ValueError("Le fichier Compose privé diffère de celui de l’installation.")
            if local["transport"] == "tcp":
                local_pg.prepare_native(PRIVATE, local)
            subprocess.run(["docker", "compose", "--env-file", settings["env_file"], "up", "-d"],
                           cwd=ROOT, env=local_pg.docker_environment(ROOT), check=True)
        return
    local = None
    remote_options = args.db_host or args.db_port or args.ca or args.maintenance_db
    admin_host = os.getenv("PGHOST", "")
    remote_admin = admin_host not in ("", "localhost", "127.0.0.1", "::1") and not admin_host.startswith("/")
    if (mode in ("private", "local") or record.exists() or options.cluster or
            (mode is None and not existing.exists() and not remote_options and not remote_admin)):
        if mode == "prepared" or remote_options:
            raise ValueError("Les options d’endpoint DBA concernent le mode --prepared.")
        if existing.exists() and not record.exists():
            raise ValueError("Ce clone contient une installation DEPLOY-01.")
        if not existing.exists():
            if not args.env_file and (ROOT / ".env").exists():
                args.env_file = ".env.demo"
            if os.path.lexists(ROOT / (args.env_file or ".env")):
                raise ValueError("Configuration privée existante. Choisir un clone neuf.")
        local = local_pg.prepare(ROOT, PRIVATE, options.cluster, options.approve_local, mode == "private")
        if not existing.exists():
            args.web_port = local_pg.select_web_port(ROOT, local["project"], args.web_port)
        args.db_port = local["port"]
        if local["transport"] == "tcp":
            local_pg.prepare_native(PRIVATE, local)
            args.ca = str(PRIVATE / "native/ca.pem")
    install(args, local)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--database", help="Base dédiée (défaut : gemapi_demo_montagny)")
    cli.add_argument("--maintenance-db", help="Base de maintenance DBA (défaut : postgres)")
    cli.add_argument("--db-host", help="Nom TLS vu depuis Docker (défaut : host.docker.internal)")
    cli.add_argument("--db-port", type=port, help="Port PostgreSQL vu depuis Docker (défaut : 5432)")
    cli.add_argument("--ca", help="Fichier PEM de l’autorité PostgreSQL si elle est privée")
    cli.add_argument("--web-port", type=port, help="Port HTTP sur la boucle locale (défaut : 8080)")
    cli.add_argument("--env-file", choices=(".env", ".env.demo"), help="Configuration Compose à créer (défaut : .env)")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--prepared", dest="mode", action="store_const", const="prepared", help="Serveur préparé par le DBA (DEPLOY-01)")
    mode.add_argument("--local", dest="mode", action="store_const", const="local", help="Préparer PostgreSQL local (défaut sur un clone neuf)")
    mode.add_argument("--rollback-local", dest="mode", action="store_const", const="rollback", help="Désactiver le login public et restaurer le HBA")
    mode.add_argument("--start-local", dest="mode", action="store_const", const="start", help="Démarrer les services déjà installés")
    mode.add_argument("--private-cluster", dest="mode", action="store_const", const="private", help="Préférer une instance native privée TLS sur le poste")
    cli.add_argument("--cluster", help="Cluster Ubuntu VERSION/NOM si plusieurs candidats")
    cli.add_argument("--approve-local", action="store_true", help="Autorisation explicite de l’administrateur local")
    args = cli.parse_args()
    try:
        PRIVATE.mkdir(mode=0o700, exist_ok=True)
        if PRIVATE.is_symlink() or PRIVATE.stat().st_mode & 0o077:
            raise ValueError("Le répertoire .gemapi-demo doit être privé (0700).")
        with (PRIVATE / "lock").open("a") as lock:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            dispatch(args)
    except subprocess.CalledProcessError as exc:
        sys.exit(f"Installation interrompue. {exc.cmd[0]} a échoué (code {exc.returncode}).")
    except BlockingIOError:
        sys.exit("Une installation est déjà en cours dans ce clone.")
    except (EOFError, ValueError, OSError) as exc:
        sys.exit(str(exc))


if __name__ == "__main__":
    main()
