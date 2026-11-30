"""Services environnementaux sur le territoire lisible par la session courante."""
from fastapi import HTTPException, Query, Request
import psycopg

from . import weather
from .map_reads import MapReader
from .vigicrues import territory_bbox

WEATHER = "/api/meteo/precipitations"
OPEN_ENVIRONMENT = {("GET", WEATHER), ("GET", WEATHER + "/echances")}
PRIVATE = {"Cache-Control": "private, no-store"}


def provider_territory(db):
    for key, table in (("bassin", "bassin_hydrographique"), ("administratif", "contour_administratif")):
        rows = db.rows(f"SELECT id, ST_AsGeoJSON(ST_Transform(geom,4326))::jsonb AS shape FROM {db.schema}.{table}")
        if rows:
            row = rows[0]
            return {"type": "FeatureCollection", "features": [{
                "type": "Feature", "id": row["id"], "geometry": row["shape"],
                "properties": {"id": row["id"], "libelle": key},
            }]}
    raise HTTPException(422, "Aucun bassin versant ni contour administratif configuré.", headers=PRIVATE)


def session_read(auth, request, operation):
    try:
        with auth.sessions.transaction(auth.token(request), expected=request.headers.get("X-Gemapi-Context", ""),
                                       readonly=True) as session:
            return operation(MapReader(session))
    except psycopg.errors.InsufficientPrivilege:
        raise HTTPException(403, "Lecture non autorisée.", headers=PRIVATE) from None


def territorial_service(auth, request, operation):
    territory = session_read(auth, request, provider_territory)
    result = operation(territory)
    if territory != session_read(auth, request, provider_territory):
        raise HTTPException(409, "Le territoire a changé pendant le chargement.", headers=PRIVATE)
    return result


def register_environment_routes(app, auth):
    def forecast(request, fetch, **kwargs):
        try:
            return territorial_service(auth, request, lambda territory: fetch(
                bbox=weather.TerritoryBbox(*territory_bbox(territory)), **kwargs))
        except weather.InvalidWeatherStepError:
            raise HTTPException(422, "Échéance indisponible.", headers=PRIVATE) from None
        except (weather.WeatherConfigurationError, weather.WeatherServiceUnavailableError,
                weather.WeatherDataUnavailableError):
            raise HTTPException(503, "Prévisions Météo-France indisponibles.", headers=PRIVATE) from None

    @app.get(WEATHER + "/echances")
    def carte_prevision_echeances(request: Request):
        return forecast(request, weather.fetch_precipitation_forecast_steps)

    @app.get(WEATHER)
    def carte_prevision_pluie(request: Request, valid_time: str | None = Query(None, max_length=40)):
        return forecast(request, weather.fetch_precipitations, valid_time=valid_time)
