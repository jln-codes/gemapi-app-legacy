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
