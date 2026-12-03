import json
from osgeo import ogr
from gemapi_webapp import infoclimat as ic
from gemapi_webapp import rain_surface as rs
from gemapi_webapp.rain_classes import classify


def box(x,y,w):
    return [[x,y],[x+w,y],[x+w,y+w],[x,y+w],[x,y]]

SHAPE = dict(type="MultiPolygon", coordinates=[
    [box(4.6,45.6,.12),box(4.64,45.64,.01)[::-1]],
    [box(4.76,45.6,.02)]])


def station(sid,lon,mm=2,partial=False):
    return dict(id=sid,name=sid,coordinates=[lon,45.65],license={"code":1},sources=[],
                periods={"1":dict(mm=mm,state="partiel" if partial else "complet",valid=20 if partial else 24,
                                  expected=24)})


def product(stations,method="thiessen"):
    return rs.calculate(rs.VERSION,method,ic.encoded(SHAPE),ic.encoded(rs.sites_from(stations,1)),"2026-12-03",1)


def test_cells_clip_holes_and_trace_coincident_stations():
    data=product([station("01",4.58),station("02",4.69,4,True),station("03",4.69,6)])
    assert len(data["sites"])==len(data["features"])==2
    coincident=data["sites"][1]
    assert coincident["partial"] and coincident["mm"]==5
    assert [r["id"] for r in coincident["members"]]==["02","03"]
    original=ic.metric_shape(SHAPE)
    cells=[ic.metric_shape(f["geometry"]) for f in data["features"]]
    # Les segments projetés sont rectilignes, hormis l'arrondi du GeoJSON.
    assert abs(sum(c.GetArea() for c in cells)-original.GetArea())<1
    assert cells[0].Intersection(cells[1]).GetArea()<1
    assert cells[0].Union(cells[1]).SymDifference(original).GetArea()<1


def test_distribution_and_cache_key():
    assert classify([])==classify([0,0])==[]
    assert len(classify([24,24.1,24.2]))==1
    assert classify([.01,.5,2])!=classify([4,30,122])
    series=[station("a",4.65,0),station("b",4.70,0)]
    a=product(series)
    assert a["classes"]==[] and all(f["properties"]["mm"]==0 for f in a["features"])
    assert product(series) is a
    assert product(series[::-1]) is a
    series[0]["periods"]["1"]["mm"]=3
    assert product(series) is not a
    for empty in ([],series[:1]):
        d=product(empty)
        assert d["reason"] and d["features"][0]["properties"]["mm"] is None
