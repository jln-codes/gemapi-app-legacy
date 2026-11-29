"""Recette Chromium sur boucle locale avec la base éphémère des tests HTTP."""
from contextlib import closing
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.request import urlopen

from psycopg import sql
from test_map_consultation import DisposableDemo, GROUPS, ROOT


class Fixture(DisposableDemo, unittest.TestCase):
    pass


def prepare_camera_fixture():
    Fixture.admin.execute(
        """INSERT INTO contour_administratif(id,geom) VALUES
        (1,ST_Transform(ST_GeomFromText(
        'MULTIPOLYGON(((2 48,2.4 48,2.4 48.4,2 48.4,2 48),
        (2.1 48.1,2.1 48.2,2.2 48.2,2.2 48.1,2.1 48.1)),
        ((2.5 48.1,2.6 48.1,2.6 48.2,2.5 48.2,2.5 48.1)))',4326),2154)) ON CONFLICT (id) DO UPDATE SET geom=excluded.geom;
        INSERT INTO bassin_hydrographique(id,geom) VALUES
        (1,ST_Multi(ST_Transform(ST_MakeEnvelope(4.6,45.5,4.8,45.7,4326),2154))) ON CONFLICT (id) DO UPDATE SET geom=excluded.geom;
        INSERT INTO cours_eau(nom,source,direction,geom) VALUES
        ('Témoin hors contour','Synthétique',true,ST_Transform(
        ST_GeomFromText('MULTILINESTRING((-1 47,-0.98 47.01))',4326),2154)),
        ('Témoin dans le recouvrement','Synthétique',true,ST_Transform(
        ST_GeomFromText('MULTILINESTRING((2.29 48.22,2.34 48.27))',4326),2154))"""
    )


def main():
    try:
        Fixture.setUpClass()
        if os.getenv("GEMAPI_TEST_CADRAGE"):
            prepare_camera_fixture()
        # Le navigateur interroge la base dès la fin du chargement de la démo.
        Fixture.admin.execute("ANALYZE")
        for user, group in zip(("lecteur", "prestataire", "gestion"), GROUPS):
            Fixture.admin.execute(sql.SQL("CREATE ROLE {} LOGIN PASSWORD {} IN ROLE {}").format(
                sql.Identifier(user), sql.Literal(Fixture.password), sql.Identifier(group)))
        with closing(socket.socket()) as listener, tempfile.TemporaryDirectory(prefix="gemapi-browser-") as folder:
            listener.bind(("127.0.0.1",0))
            listener.listen()
            port=listener.getsockname()[1]
            origin=f"http://127.0.0.1:{port}"
            media = Path(folder) / "medias"
            shutil.copytree(ROOT / "demo" / "photos", media / "photos")
            env=dict(os.environ,MEDIA_ROOT=str(media),AUTH_ORIGIN=origin,AUTH_ATTEMPTS_PER_MINUTE="100",GEMAPI_E2E_URL=origin,
                     GEMAPI_TEST_PASSWORD=Fixture.password)
            if os.getenv("GEMAPI_TEST_ABSOLUTE_SECONDS"):
                env["AUTH_ABSOLUTE_SECONDS"] = os.environ["GEMAPI_TEST_ABSOLUTE_SECONDS"]
                env["AUTH_IDLE_SECONDS"] = env["AUTH_ABSOLUTE_SECONDS"]
            server=subprocess.Popen([sys.executable,"-m","uvicorn","digues_webapp.app:app","--fd",str(listener.fileno()),
                                     "--no-access-log"],cwd=ROOT,env=env,pass_fds=(listener.fileno(),))
            try:
                for _ in range(30):
                    try:
                        with urlopen(origin+"/api/health",timeout=1): break
                    except OSError:
                        time.sleep(.3)
                subprocess.run(["npx","--no-install","playwright","test","--workers=1",
                                "--output="+str(Path(folder) / "resultats"),*(sys.argv[1:] or ["gemapi-base.spec.js","gemapi-carte.spec.js","gemapi-shell.spec.js"])],
                               check=True,cwd=ROOT,env=env)
            finally:
                server.terminate()
                server.wait(timeout=30)
    finally:
        Fixture.doClassCleanups()


if __name__=="__main__":
    main()
