"""Independent checks: bridge clearances, known landmark heights, and satellite-detected buildings with no footprint."""
import glob
import json
import geopandas as gpd
import numpy as np
import rasterio
import shapely
from rasterio.enums import Resampling
from rasterio.features import rasterize
from scipy import ndimage as nd
from common import *
from roads import network

q = network.check(network.load(Terrain())); print('roads and rails:', q)
assert q['under_4m'] == 0 and q['below_ground'] == 0, 'a bridge is too low over what it crosses, or a deck is under the ground'
from roads.check import check as check_roads
import pickle
r = check_roads(pickle.load(open(f'{WORK}/network.pkl', 'rb'))); print('road network:', f"{r['ways']} ways, {r['km']:.1f} km, {r['faults']} faults, largest join step {r['worst']:.2f} m")
assert r['faults'] == 0, r['details'][:10]
B = gpd.read_parquet(f'{WORK}/buildings.parquet'); B = B[B.keep]
c = shapely.get_coordinates(shapely.centroid(B.geometry.values)); tr = shapely.STRtree(B.geometry.values)
# published architectural heights (m), lon, lat
for n, h, lon, lat in [('UOB Plaza One', 280, 103.8505, 1.2855), ('Guoco Tower', 290, 103.8457, 1.2770), ('Marina Bay Sands', 207, 103.8607, 1.2834), ('Swissotel The Stamford', 226, 103.8535, 1.2933), ('Pinnacle@Duxton', 156, 103.8413, 1.2771), ('Capital Tower', 254, 103.8474, 1.2777), ('CapitaSpring', 280, 103.8498, 1.2843), ('ION Orchard / Orchard Residences', 218, 103.8319, 1.3040), ('Republic Plaza', 280, 103.8510, 1.2832)]:
    x, y = to_svy.transform(lon, lat); q = tr.query(shapely.Point(x, y).buffer(70), predicate='intersects')
    print(f'{n:36s} published {h:4d}  map {B.h.values[q].max():6.1f}  {["tagged","HDB","levels","measured","estimated"][int(B.s.values[q[B.h.values[q].argmax()]])]}')
sub = gpd.read_file(f'{RAW}/subzones.geojson').to_crs(32648); sg = shapely.union_all(shapely.make_valid(sub.geometry.values))
g = shapely.buffer(B.geometry.to_crs(32648).values, 6)
seen = miss = foot = 0
for f in sorted(glob.glob(f'{RAW}/heights/*.tif')):
    with rasterio.open(f) as r:
        q = np.nonzero(shapely.intersects(shapely.box(*r.bounds), g))[0]
        if not len(q): continue
        n = r.width // 8; pr, h = r.read([3, 2], out_shape=(2, n, n), resampling=Resampling.average); tf = r.transform * rasterio.Affine.scale(8)
        m = rasterize([sg], (n, n), transform=tf).astype(bool); b = rasterize(((g[i], 1) for i in q), (n, n), transform=tf).astype(bool)
        d = nd.binary_opening((pr > .5) & m, iterations=1)
        seen += d.sum(); miss += (d & ~b).sum()
print(f'satellite building pixels with a footprint: {1 - miss / seen:.1%}')
