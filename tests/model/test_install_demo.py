"""Recette DEPLOY-01 sur un cluster PostgreSQL/PostGIS jetable avec TLS."""
from argparse import Namespace
import hashlib
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import install_demo as installer
from demo_runtime import install_photos


class DemoInstallTests(unittest.TestCase):
    def test_media_is_additive_and_reports_conflicts(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            fixtures, volume = root / "fixtures", root / "media"
            fixtures.mkdir()
            volume.mkdir()
            first = fixtures / "first.jpg"
            first.write_bytes(b"1")
            install_photos(fixtures, volume, seed=True)
            (volume / "extra.jpg").write_bytes(b"operator")
            install_photos(fixtures, volume, seed=False)
            (fixtures / "second.jpg").write_bytes(b"2")
            (volume / first.name).write_bytes(b"edited")
            with self.assertRaisesRegex(ValueError, "Photographie différente"):
                install_photos(fixtures, volume, seed=True)
            self.assertEqual((volume / first.name).read_bytes(), b"edited")
            self.assertEqual((volume / "extra.jpg").read_bytes(), b"operator")
            self.assertFalse((volume / "second.jpg").exists())

    def test_existing_env_is_preserved(self):
        with TemporaryDirectory() as directory, patch.object(installer, "ROOT", Path(directory)):
            root = Path(directory)
            (root / ".env").write_bytes(b"existing-private-settings")
            args = Namespace(database=None, db_host=None, db_port=None, web_port=None,
                             env_file=None, ca=None, maintenance_db=None)
            with patch.object(installer, "PRIVATE", root):
                with self.assertRaisesRegex(ValueError, "Configuration existante conservée"):
                    installer.load_settings(args)
                args.env_file = ".env.demo"
                settings = installer.load_settings(args)
                self.assertEqual(installer.load_settings(args), settings)
            self.assertEqual((root / ".env").read_bytes(), b"existing-private-settings")

    @unittest.skipUnless(shutil.which("pg_config") and shutil.which("openssl"),
                         "PostgreSQL et openssl requis")
    def test_sql_tls_permissions_and_reexecution(self):
        bindir = Path(subprocess.check_output(["pg_config", "--bindir"], text=True).strip())
        if not (bindir / "initdb").is_file() or os.getuid() == 0:
            self.skipTest("Serveur PostgreSQL et compte Unix non root requis")

        with TemporaryDirectory(prefix="gemapi-deploy-test-") as directory:
            root = Path(directory)
            data = root / "pgdata"
            subprocess.run([bindir / "initdb", "-D", data, "-U", "postgres", "-A", "trust",
                            "--no-locale", "--encoding=UTF8"], check=True, stdout=subprocess.DEVNULL)
            cert, key = data / "server.crt", data / "server.key"
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
                            "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost",
                            "-days", "1", "-keyout", key, "-out", cert],
                           check=True, capture_output=True)
            key.chmod(0o600)
            database = "gemapi_demo_test"
            login = database + "_web"
            groups = tuple(database + suffix for suffix in ("_consultation", "_prestations", "_patrimoine"))
            scoped = (f"hostssl {database} {login} 127.0.0.1/32 scram-sha-256\n"
                      f"host all {login} all reject\n"
                      f"local all {login} reject\n")
            hba = data / "pg_hba.conf"
            hba.write_text(scoped + "local all postgres trust\nhostssl all postgres 127.0.0.1/32 scram-sha-256\n")
            try:
                with socket.socket() as listener:
                    listener.bind(("127.0.0.1", 0))
                    port = str(listener.getsockname()[1])
            except PermissionError:
                self.skipTest("Sockets TCP interdits dans cet environnement")
            control = [bindir / "pg_ctl", "-D", data]
            subprocess.run([*control, "-l", root / "postgres.log", "-o",
                            f"-c listen_addresses=127.0.0.1 -c ssl=on -p {port} -k {root}", "-w", "start"],
                           check=True, stdout=subprocess.DEVNULL)
            try:
                with patch.dict(os.environ, {"PGHOST": str(root), "PGPORT": port, "PGUSER": "postgres"}), \
                     patch.object(installer, "PRIVATE", root):
                    installer.psql("postgres", "ALTER ROLE postgres PASSWORD 'DbaSynth_123';",
                                   installer.admin_environment())
                    admin_pass = root / "admin-pass"
                    admin_pass.write_text(f"localhost:{port}:*:postgres:DbaSynth_123\n")
                    admin_pass.chmod(0o600)
                    with patch.dict(os.environ, {"PGHOST": "localhost", "PGSSLROOTCERT": str(cert),
                                                 "PGPASSFILE": str(admin_pass)}):
                        self.qualify_sql(root, database, groups, login, cert, bindir)
            finally:
                subprocess.run([*control, "-m", "fast", "-w", "stop"],
                               check=True, stdout=subprocess.DEVNULL)

    def qualify_sql(self, root, database, groups, login, cert, bindir):
        env = installer.admin_environment()
        query = lambda statement, db="postgres": installer.psql(db, statement, env)
        query("CREATE DATABASE digues_app;")
        query("CREATE TABLE public.temoin (value text); INSERT INTO public.temoin VALUES ('intact');", "digues_app")
        query("CREATE DATABASE gemapi_demo_existing;")
        with self.assertRaisesRegex(ValueError, "provenance incompatible"):
            # An unrelated installation may have supplied valid dedicated HBA entries.
            with patch.object(installer, "check_hba"):
                other = {"database": "gemapi_demo_existing", "maintenance_db": "postgres"}
                installer.install_sql(other, groups, login, "foreign")
        settings = {"database": database, "maintenance_db": "postgres", "password": "Synthetique_24"}
        marker = "gemapi:montagny:synthetique"
        with self.assertRaisesRegex(ValueError, "Isoler le login public"):
            installer.check_hba(lambda _: '[[], false]', database, login)
        incomplete = root / "incomplete"
        incomplete.mkdir()
        (incomplete / "fixture.jpg").touch()
        with patch.object(installer, "PHOTOS", incomplete), self.assertRaises(subprocess.CalledProcessError):
            installer.install_sql(settings, groups, login, marker)
        self.assertEqual(query("SELECT count(*) FROM pg_extension WHERE extname='postgis'", database), "0")
        self.assertEqual(query(f"SELECT count(*) FROM pg_roles WHERE rolname='{login}'"), "0")
        installer.install_sql(settings, groups, login, marker)

        counts = query("""SELECT (SELECT count(*) FROM gemapi.communes),
            (SELECT count(*) FROM gemapi.contour_administratif),
            (SELECT count(*) FROM gemapi.bassin_hydrographique),
            (SELECT count(*) FROM gemapi.cours_eau),
            (SELECT count(*) FROM gemapi.systemes),
            (SELECT count(*) FROM gemapi.prestations),
            (SELECT count(*) FROM gemapi.desordres),
            (SELECT count(*) FROM gemapi.observations);""", database)
        self.assertEqual(counts, "64|1|1|6|2|100|100|161")
        def fingerprint():
            dump = subprocess.check_output(
                [bindir / "pg_dump", "--schema=gemapi", "--data-only", database], env=env
            )
            return hashlib.sha256(b"\n".join(
                line for line in dump.splitlines() if not line.startswith((b"\\restrict ", b"\\unrestrict "))
            )).hexdigest()

        before = fingerprint()

        passfile = root / "passfile"
        passfile.write_text(f"localhost:{env['PGPORT']}:*:{login}:{settings['password']}\n")
        passfile.chmod(0o600)
        public_env = {**env, "PGHOST": "localhost", "PGUSER": login, "PGPASSFILE": str(passfile),
                      "PGSSLROOTCERT": str(cert), "PGREQUIREAUTH": "scram-sha-256"}
        self.assertEqual(installer.psql(database, f"""
            SELECT ssl, pg_has_role(current_user, '{groups[2]}', 'USAGE'),
                   has_database_privilege(current_database(), 'CREATE'),
                   has_schema_privilege('gemapi', 'CREATE'),
                   has_table_privilege('gemapi.systemes', 'TRUNCATE'),
                   EXISTS (SELECT FROM pg_roles WHERE pg_has_role(oid, 'MEMBER')
                           AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
            FROM pg_stat_ssl WHERE pid=pg_backend_pid();
        """, public_env), "t|t|f|f|f|f")
        self.assertEqual(installer.psql(database, r"""
            BEGIN;
            INSERT INTO gemapi.systemes (libelle) VALUES ('Témoin DEPLOY-03') RETURNING id \gset
            UPDATE gemapi.systemes SET commentaire='modifié' WHERE id=:'id' RETURNING commentaire;
            DELETE FROM gemapi.systemes WHERE id=:'id' RETURNING libelle;
            ROLLBACK;
        """, public_env), "modifié\nTémoin DEPLOY-03")
        forbidden = subprocess.run(["psql", "-XAtw", "-d", "digues_app", "-c", "SELECT 1"],
                                   env=public_env, capture_output=True, text=True)
        self.assertNotEqual(forbidden.returncode, 0)
        self.assertIn("rejects connection", forbidden.stderr)
        installer.install_sql(settings, groups, login, marker)
        self.assertEqual(query("SELECT value FROM public.temoin;", "digues_app"), "intact")
        self.assertEqual(before, fingerprint())


if __name__ == "__main__":
    unittest.main()
