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


def test_idw_clipping_resolution_common_scale_and_coverage():
    stations=[station("a",4.58,0),station("b",4.70,10,True),station("c",4.67,4),station("d",4.67,8)]
    stations[2]["coordinates"][1]=stations[3]["coordinates"][1]=45.68
    d=product(stations,"idw")
    t=product(stations)
    assert d["classes"]==t["classes"] and d["sites"]==t["sites"]
    assert d["grid"]["step_m"]>=d["grid"]["median_neighbour_m"]/3-1
    assert 0<d["grid"]["cells"]<=48*48
    assert all(0<=f["properties"]["mm"]<=10 and f["properties"]["partial"] for f in d["features"])
    assert abs(sum(ic.metric_shape(f["geometry"]).GetArea() for f in d["features"])-ic.metric_shape(SHAPE).GetArea())<1
    sites=d["sites"]
    assert rs.interpolate(sites,sites[0]["x"],sites[0]["y"])==sites[0]["mm"]
    assert product(stations[:2],"idw")["reason"]
    for s in stations: s["periods"]["1"]["mm"]=0
    assert all(f["properties"]["mm"]==0 for f in product(stations,"idw")["features"])


def test_persistent_product_from_identical_source(tmp_path,monkeypatch):
    from gemapi_webapp.rain_cache import RainCache
    cache=RainCache(tmp_path)
    data={"end":"2026-12-03T00:00:00Z","stations":[station("01",4.58),station("02",4.70)]}
    def cached(self,territory,*,acquire):
        assert not acquire
        return data
    monkeypatch.setattr(RainCache,"read",cached)
    territory={"features":[{"geometry":SHAPE}]}
    first=rs.surface(cache,territory,1,"thiessen")
    rs.calculate.cache_clear()
    assert rs.surface(RainCache(tmp_path),territory,1,"thiessen")==first
    assert rs.calculate.cache_info().misses==0
    data["stations"][0]["periods"]["1"]["mm"]=3
    assert rs.surface(cache,territory,1,"thiessen")!=first
    assert rs.calculate.cache_info().misses==1
