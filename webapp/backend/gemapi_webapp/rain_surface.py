"""Surfaces de pluie dans le référentiel métrique métropolitain de GEMAPI."""
from collections import defaultdict
from contextlib import closing
from functools import lru_cache
import json
import math
import statistics
from threading import Lock
import zlib

from osgeo import ogr
from . import infoclimat as ic

from .rain_classes import classify

VERSION = 2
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


def geographic_feature(result, to_wgs, properties):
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
            feature = geographic_feature(boundary.Intersection(polygon(vertices)),to_wgs,
                                      dict(site=index,mm=site["mm"],partial=site["partial"]))
            if feature:
                features.append(feature)
    return features


def distance(a, b):
    return math.hypot(a["x"]-b["x"], a["y"]-b["y"])


def interpolate(sites, x, y):
    weights = []
    for site in sites:
        squared = (site["x"]-x)**2+(site["y"]-y)**2
        if squared == 0:
            return site["mm"]
        weights.append(1/squared)
    return math.fsum(s["mm"]*w for s,w in zip(sites,weights))/math.fsum(weights)


def idw(boundary, sites, hull):
    xmin,xmax,ymin,ymax = boundary.GetEnvelope()
    nearest = statistics.median(min(distance(s,t) for t in sites if t is not s) for s in sites)
    step = math.ceil(max(math.sqrt(boundary.GetArea()/len(sites))/3, nearest/3,
                         (xmax-xmin)/48, (ymax-ymin)/48, 1))
    to_wgs = ic.transform(2154,4326)
    partial = any(s["partial"] for s in sites)
    features = []
    for col in range(math.ceil((xmax-xmin)/step)):
        x = xmin+col*step
        for row in range(math.ceil((ymax-ymin)/step)):
            y = ymin+row*step
            cell = polygon([(x,y),(x+step,y),(x+step,y+step),(x,y+step)])
            clipped = boundary.Intersection(cell)
            if clipped is None or clipped.IsEmpty() or clipped.GetDimension()!=2:
                continue
            point = ogr.Geometry(ogr.wkbPoint)
            point.AddPoint_2D(x+step/2,y+step/2)
            if not clipped.Intersects(point):
                point = clipped.PointOnSurface()
            props = dict(mm=interpolate(sites,point.GetX(),point.GetY()), partial=partial,
                         extrapolated=not hull.Intersects(point))
            feature = geographic_feature(clipped,to_wgs,props)
            if feature:
                features.append(feature)
    return features, dict(step_m=step, power=2, median_neighbour_m=round(nearest), cells=len(features))


def site_hull(sites):
    points = ogr.Geometry(ogr.wkbMultiPoint)
    for s in sites:
        point = ogr.Geometry(ogr.wkbPoint)
        point.AddPoint_2D(s["x"],s["y"])
        points.AddGeometry(point)
    return points.ConvexHull()


@lru_cache(maxsize=24)
def calculate(version, method, shape, observations, end, days):
    sites = json.loads(observations)
    classes = classify([s["mm"] for s in sites])
    boundary = ic.metric_shape(json.loads(shape))
    grid = None
    reason = ""
    if not sites:
        reason = "Aucun cumul admissible."
    elif method == "idw":
        hull = site_hull(sites)
        if len(sites)<3 or hull.GetDimension()!=2:
            reason = "IDW : trois sites distincts non alignés sont nécessaires."
        else:
            features, grid = idw(boundary,sites,hull)
    elif len(sites)<2:
        reason = "Deux sites distincts sont nécessaires."
    else:
        features = thiessen(boundary,sites)
    if reason:
        features = [dict(type="Feature",geometry=json.loads(shape),properties={"mm":None,"partial":False})]
    return dict(type="FeatureCollection",features=features,sites=sites,classes=classes,reason=reason,
                method=method,end=end,days=days,grid=grid)


def surface(cache, territory, days, method):
    data = cache.read(territory, acquire=False)
    shape = ic.encoded(territory["features"][0]["geometry"])
    sites = ic.encoded(sites_from(data["stations"], days))
    key = ic.fingerprint([VERSION,method,shape,sites,data["end"],days])
    with _calculation_lock, closing(cache.connection()) as db:
        stored = db.execute("SELECT payload FROM product WHERE signature=?", (key,)).fetchone()
        if stored:
            return json.loads(zlib.decompress(stored[0]))
        result = calculate(VERSION,method,shape,sites,data["end"],days)
        with db:
            db.execute("INSERT OR REPLACE INTO product VALUES (?,?,?)",
                       (key,data["end"],zlib.compress(ic.encoded(result).encode(), 3)))
        return result
