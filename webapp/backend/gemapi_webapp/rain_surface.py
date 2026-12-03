"""Surfaces de pluie dans le référentiel métrique métropolitain de GEMAPI."""
from collections import defaultdict
from functools import lru_cache
import json
import statistics
from threading import Lock

from osgeo import ogr
from . import infoclimat as ic

from .rain_classes import classify

VERSION = 1
_calculation_lock = Lock()


def sites_from(stations, days):
    by_coord = defaultdict(list)
    for station in stations:
        p = station["periods"][str(days)]
        if p["state"] in ("complet","partiel"):
            by_coord[tuple(station["coordinates"])].append(dict(id=station["id"],name=station["name"],
                mm=p["mm"], valid=p["valid"],expected=p["expected"],license=station["license"],
                sources=station["sources"]))
    projection = ic.transform(4326,2154)
    sites = []
    for (lon,lat),members in sorted(by_coord.items()):
        members.sort(key=lambda r:r["id"])
        x,y,_ = projection.TransformPoint(lon,lat)
        sites.append(dict(x=x,y=y,members=members,mm=statistics.mean(r["mm"] for r in members),
                          partial=any(r["valid"]<r["expected"] for r in members)))
    return sites


def polygon(vertices):
    ring = ogr.Geometry(ogr.wkbLinearRing)
    for x,y in vertices:
        ring.AddPoint_2D(x,y)
    ring.CloseRings()
    geom = ogr.Geometry(ogr.wkbPolygon)
    geom.AddGeometry(ring)
    return geom


def half_plane(vertices, site, other):
    # Signe de la projection sur la normale à la médiatrice (repère local).
    dx,dy = other["x"]-site["x"],other["y"]-site["y"]
    mx,my = site["x"]+dx/2,site["y"]+dy/2
    clipped = []
    x,y = vertices[-1]
    a = (x-mx)*dx+(y-my)*dy
    for u,v in vertices:
        b = (u-mx)*dx+(v-my)*dy
        if (a<=0) != (b<=0):
            t = a/(a-b)
            clipped.append((x+t*(u-x),y+t*(v-y)))
        if b<=0:
            clipped.append((u,v))
        x,y,a = u,v,b
    return clipped


def clipped_feature(boundary, cell, to_wgs, properties):
    result = boundary.Intersection(cell)
    if result is None or result.IsEmpty():
        return None
    # Une intersection sur le bord peut comporter un point ou une ligne isolée.
    polys = ogr.Geometry(ogr.wkbMultiPolygon)
    def collect(g):
        kind = g.GetGeometryName()
        if kind == "POLYGON":
            polys.AddGeometry(g)
        elif kind in ("GEOMETRYCOLLECTION","MULTIPOLYGON"):
            for i in range(g.GetGeometryCount()):
                collect(g.GetGeometryRef(i))
    collect(result)
    if not polys.GetGeometryCount():
        return None
    polys.Transform(to_wgs)
    return dict(type="Feature", geometry=json.loads(polys.ExportToJson()),properties=properties)


def thiessen(boundary, sites):
    xmin,xmax,ymin,ymax = boundary.GetEnvelope()
    features = []
    to_wgs = ic.transform(2154,4326)
    for index,site in enumerate(sites):
        vertices = [(xmin,ymin),(xmax,ymin),(xmax,ymax),(xmin,ymax)]
        for other in sites:
            if site is not other and vertices:
                vertices = half_plane(vertices,site,other)
        if len(vertices)>=3:
            feature = clipped_feature(boundary,polygon(vertices),to_wgs,
                                      dict(site=index,mm=site["mm"],partial=site["partial"]))
            if feature:
                features.append(feature)
    return features


@lru_cache(maxsize=24)
def calculate(version, method, shape, observations, end, days):
    sites = json.loads(observations)
    classes = classify([s["mm"] for s in sites])
    boundary = ic.metric_shape(json.loads(shape))
    if len(sites)<2:
        reason = "Aucun cumul admissible." if not sites else "Deux sites distincts sont nécessaires."
        features = [dict(type="Feature",geometry=json.loads(shape),properties={"mm":None,"partial":False})]
    else:
        reason = ""
        features = thiessen(boundary,sites)
    return dict(type="FeatureCollection",features=features,sites=sites,classes=classes,reason=reason,
                method=method,end=end,days=days)


def surface(cache, territory, days, method):
    data = cache.read(territory, acquire=False)
    shape = ic.encoded(territory["features"][0]["geometry"])
    sites = ic.encoded(sites_from(data["stations"], days))
    with _calculation_lock:
        return calculate(VERSION,method,shape,sites,data["end"],days)
