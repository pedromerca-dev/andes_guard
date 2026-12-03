"""Regenera los JSON de frontend a partir de data/static.npz y data/test.npz."""
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "data"
OUT.mkdir(parents=True, exist_ok=True)

st = np.load(ROOT / "data" / "static.npz")
te = np.load(ROOT / "data" / "test.npz")

def edges(v):
    v = np.asarray(v, dtype=float)
    mids = (v[:-1] + v[1:]) / 2
    return np.r_[v[0] - (mids[0]-v[0]), mids, v[-1] + (v[-1]-mids[-1])]

def grid_geojson(lats, lons, values):
    le, oe = edges(lats), edges(lons)
    features = []
    for r, lat in enumerate(lats):
        for c, lon in enumerate(lons):
            south, north = sorted((le[r], le[r+1]))
            west, east = sorted((oe[c], oe[c+1]))
            features.append({
                "type": "Feature",
                "properties": {"value": float(values[r,c]), "row": r, "col": c},
                "geometry": {"type": "Polygon", "coordinates": [[
                    [west,south],[east,south],[east,north],[west,north],[west,south]
                ]]}
            })
    return {"type":"FeatureCollection","features":features}

dem = grid_geojson(st["wrf_lats"], st["wrf_lons"], st["dem"])
(OUT/"dem-grid.geojson").write_text(json.dumps(dem, separators=(",",":")))

X = te["X"]
payload = {
    "source":"GFS input from test.npz (not model output)",
    "resolutionKm":27,
    "variable":"T",
    "unit":"°C",
    "timesUTC":te["times"].astype(str).tolist(),
    "grid":{
        "rows":int(X.shape[1]),"cols":int(X.shape[2]),
        "latitudes":st["gfs_lats"].astype(float).tolist(),
        "longitudes":st["gfs_lons"].astype(float).tolist()
    },
    "temperatureC":np.round(X[:,:,:,1]-273.15,3).tolist()
}
(OUT/"gfs-temperature.json").write_text(json.dumps(payload, separators=(",",":")))
print("Datos regenerados en public/data/")
