"""Contrats des services avancés sur une reconstruction privée de Montagny."""
import unittest
from unittest.mock import patch
from psycopg import sql
from fastapi.testclient import TestClient
from gemapi_webapp.app import create_app
from gemapi_webapp import weather
from test_map_consultation import DisposableDemo, GROUPS, ORIGIN


class ServicesTest(DisposableDemo, unittest.TestCase):
    def test_weather_uses_authenticated_basin_and_rechecks_after_provider(self):
        self.admin.execute(sql.SQL("CREATE ROLE meteo_test LOGIN PASSWORD {} IN ROLE {}").format(
            sql.Literal(self.password), sql.Identifier(GROUPS[0])))
        path = "/api/meteo/precipitations/echances"
        with patch.object(weather, "fetch_precipitation_forecast_steps", return_value={"forecast_steps": []}) as fetch:
            with TestClient(create_app(), base_url=ORIGIN) as client:
                self.assertEqual(client.get(path).status_code, 401)
            fetch.assert_not_called()
            with self.login("meteo_test") as client:
                cloud = client.get(path, params={"bbox":"0,0,1,1"})
                self.assertEqual(cloud.status_code, 200, cloud.text)
                self.assertIn("no-store", cloud.headers["cache-control"])
                bbox = fetch.call_args.kwargs["bbox"].as_tuple()
                expected = self.admin.execute("""SELECT ST_XMin(g),ST_YMin(g),ST_XMax(g),ST_YMax(g)
                  FROM (SELECT ST_Transform(geom,4326) g FROM bassin_hydrographique) source""").fetchone()
                for actual, value in zip(bbox, expected):
                    self.assertAlmostEqual(actual, value, places=7)
                def revoke(**kwargs):
                    self.admin.execute("ALTER ROLE meteo_test NOLOGIN")
                    return {"private_response":"à ne pas restituer"}
                fetch.side_effect = revoke
                refused = client.get(path)
                self.assertIn(refused.status_code,(401,403))
                self.assertNotIn("private_response",refused.text)

    def test_lidar_uses_individual_rights_and_physical_descendants(self):
        for user in ("lecture", "prestation", "patrimoine"):
            with self.login(user) as client:
                response = client.get("/api/lidar/emprises")
                self.assertEqual(response.status_code, 200, response.text)
                rows = response.json()
                self.assertEqual({r["type"] for r in rows}, {"SE", "AH"})
                selection = [{"type": r["type"], "id": r["id"]} for r in rows]
                response = client.post("/api/lidar/masks/v1", json={"ensembles": selection})
                self.assertEqual(response.status_code, 200, response.text)
                result = response.json()
                self.assertEqual(result["crs"], "EPSG:2154")
                self.assertEqual(result["radius_m"], 25)
                kinds = {c["resource"] for m in result["masks"] for c in m["contributors"]}
                self.assertEqual(kinds, {"TRONCON", "OUVRAGE", "ZONE_STOCKAGE"})
                self.assertTrue(all(m["status"] == "READY" for m in result["masks"]))
                self.assertIn("no-store", response.headers["cache-control"])
                self.assertEqual(client.post("/api/lidar/masks/v1", json={"ensembles":selection},
                                  headers={"X-Gemapi-CSRF":""}).status_code, 403)

    def test_renderer_call_and_revocation_before_delivery(self):
        import os
        import secrets
        from gemapi_webapp import lidar_distribution
        from gemapi_webapp.lidar_masks import _project_source
        for srid in (2154, 3950):
            geometry = self.admin.execute("SELECT ST_AsEWKB(ST_Transform(ST_SetSRID(ST_Point(4.7,45.6),4326),%s))",
                                          (srid,)).fetchone()[0]
            actual, projected, error = _project_source(self.admin, geometry)
            self.assertEqual((actual, error), (srid, None))
            self.assertTrue(projected)
        self.admin.execute(sql.SQL("CREATE ROLE relief_test LOGIN PASSWORD {} IN ROLE {}").format(
                           sql.Literal(self.password),sql.Identifier(GROUPS[0])))
        with self.login("relief_test") as client, patch.dict(os.environ,{
                "BASEMAP_RASTER_URL":"http://renderer.test", "LIDAR_INTERNAL_TOKEN":secrets.token_urlsafe(36)}):
            row = client.get("/api/lidar/emprises").json()[0]
            body = {"ensembles":[{"type":row["type"],"id":row["id"]}],"policy_version":1,
                    "vue":{"bbox":row["bbox"],"crs":"EPSG:2154","level":0}}
            async def renderer(request, path, request_body, **kw):
                self.assertEqual(request_body["masks"]["masks"][0]["status"], "READY")
                if path.endswith("/block"):
                    self.admin.execute("ALTER ROLE relief_test NOLOGIN")
                    return 200, {"content-type":"image/geotiff","x-lidar-status":"DATA"}, b"terrain-prive"
                return 200, {}, b'{"blocks":[]}'
            with patch.object(lidar_distribution, "_call_while_connected", renderer):
                plan = client.post("/api/lidar/blocks/v1/plan",json=body)
                self.assertEqual(plan.status_code,200,plan.text)
                result = client.post("/api/lidar/blocks/v1/read",json=body | {"bloc":{"ix":0,"iy":0,"id":"0"*64}})
                self.assertIn(result.status_code,(401,403))
                self.assertNotIn(b"terrain-prive",result.content)
