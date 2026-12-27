"""Search index, map labels, terrain grid and the tile manifest."""
import gzip
import json
import geopandas as gpd
import numpy as np
import osmium
import pandas as pd
import shapely
from common import *

T = Terrain()
S, seen = [], set()
def add(name, sub, x, y, typ, rank, z=0):
    k = (name.lower(), sub.lower(), int(x // 150), int(y // 150))
    if name and k not in seen:
        seen.add(k); S.append([name, sub, round(float(x)), round(float(y)), typ, rank, round(float(T(x, y) + z))])

ex = gpd.read_file(f'{RAW}/mrt_exits.geojson').to_crs(CRS)
ex['n'] = ex.STATION_NA.str.replace(r' (MRT|LRT) STATION$', '', regex=True).str.title()
CODES = {'CC9': 'Paya Lebar', 'CC30': 'Keppel', 'CC31': 'Cantonment', 'CC32': 'Prince Edward Road', 'DT4': 'Hume', 'DT18': 'Telok Ayer', 'DT36': 'Xilin', 'DT37 / TE31': 'Sungei Bedok', 'TE30': 'Bedok South', 'NE18': 'Punggol Coast'}
ex['n'] = [CODES.get(n.upper(), n) for n in ex.n]   # LTA files some newer exits under the line code
ex['k'] = np.where(ex.STATION_NA.str.contains('LRT'), 'LRT station', 'MRT station')
for (n, k), g in ex.groupby(['n', 'k']): add(n, k, g.geometry.x.mean(), g.geometry.y.mean(), 'station', 6, 12)
sub = gpd.read_file(f'{RAW}/subzones.geojson').to_crs(CRS); sub['geometry'] = sub.make_valid()
for n, g in sub.dissolve('PLN_AREA_N').iterrows(): p = g.geometry.representative_point(); add(n.title(), 'Planning area', p.x, p.y, 'area', 10, 40)
for r in sub.itertuples(): p = r.geometry.representative_point(); add(r.SUBZONE_N.title(), 'Subzone, ' + r.PLN_AREA_N.title(), p.x, p.y, 'subzone', 4, 25)
B = gpd.read_parquet(f'{WORK}/buildings.parquet'); B = B[B.keep | (B.src == 'osm')]
c = shapely.get_coordinates(shapely.centroid(B.geometry.values))
for r, (x, y) in zip(B.itertuples(), c):
    t = json.loads(r.t); n = t.get('name:en') or t.get('name') or ''
    adr = f"{r.blk or t.get('addr:housenumber', '')} {r.street or t.get('addr:street', '')}".strip()
    pc = r.postal if r.postal not in ('nan', 'None', '') else t.get('addr:postcode', '')
    sb = ', '.join(v for v in (adr, pc) if v)
    lm = bool('wikidata' in t or t.get('tourism') in ('attraction', 'museum')) and r.src != 'hdb'
    if n: add(n, sb or r.kind.title(), x, y, 'landmark' if lm else 'building', (5 + min(r.h, 280) / 100) if lm else 2 + min(r.h, 280) / 140, r.h)
    if r.src in ('hdb', 'hdbuc') and adr and r.blk: add(('Blk ' if not n else 'Blk ') + adr, f'HDB{", " + pc if pc else ""}', x, y, 'hdb', 0, r.h)
nd = pd.read_parquet(f'{WORK}/nodes.parquet')
sg = shapely.buffer(shapely.union_all(sub.geometry.values), 50); shapely.prepare(sg)
for r in nd.itertuples():
    t = json.loads(r.tags); n = t.get('name:en') or t.get('name')
    if not n or not shapely.contains_xy(sg, r.x, r.y): continue
    if t.get('tourism') in ('attraction', 'museum', 'viewpoint') or t.get('natural') == 'peak': add(n, (t.get('tourism') or 'peak').title(), r.x, r.y, 'landmark', 4, 5)
    elif t.get('amenity') in ('school', 'hospital', 'place_of_worship', 'food_court', 'marketplace') or t.get('shop') == 'mall': add(n, (t.get('amenity') or 'mall').replace('_', ' ').title(), r.x, r.y, 'place', 1, 5)
S.sort(key=lambda r: -r[5])
open(f'{OUT}/search.bin', 'wb').write(gzip.compress(json.dumps(S, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))
open(f'{OUT}/terrain.bin', 'wb').write(gzip.compress(np.round((T.h + 60) * 100).clip(0, 65535).astype('<u2').tobytes(), 9, mtime=0))
m = json.load(open(f'{WORK}/tiles.json')); raw = json.load(open(f'{RAW}/manifest.json'))
raw['osm.pbf']['updated'] = osmium.io.Reader(f'{RAW}/osm.pbf').header().get('osmosis_replication_timestamp')
d = lambda k: pd.to_datetime(raw[k]['updated']).strftime('%-d %b %Y')
v = B[B.keep]; 
m |= dict(cell=CELL, gw=GW, gh=GH, totals=np.array([t['n'] for t in m['tiles']]).sum(0).tolist(),
          heightSources=[int((v.s == i).sum()) for i in range(5)],
          sources=[['LTA bus stops', '2026-10-04'], ['HDB building outlines', d('hdb_buildings.geojson')], ['HDB storeys and years', d('hdb_property.csv')], ['HDB construction sites', d('hdb_construction.geojson')], ['SLA coastline, water, contours', d('sla_polygons.geojson')],
                   ['LTA station exits', d('mrt_exits.geojson')], ['OpenStreetMap', d('osm.pbf')], ['Overture Maps gap filling', pd.to_datetime(open(f'{RAW}/overture.txt').read()[:10]).strftime('%-d %b %Y')], ['Google Open Buildings heights', '30 Jun 2023']])
json.dump(m, open(f'{OUT}/manifest.json', 'w'), separators=(',', ':'))
print(len(S), 'search entries', S[:3], m['totals'], m['sources'])

# overview map: 100 m wide pixels / 0.5 = 50 m per pixel, north up
import pickle
from PIL import Image
from rasterio.features import rasterize
import rasterio
OX, OY, OW, OH, PX = 2000, 20000, 52000, 31000, 50
gr = pickle.load(open(f'{WORK}/ground.pkl', 'rb'))['polys']
tf = rasterio.Affine(PX / 2, 0, OX, 0, -PX / 2, OY + OH); shape = (OH * 2 // PX, OW * 2 // PX)
im = np.full((*shape, 3), (143, 184, 200), 'u1')
for k, col in [('abroad', (206, 208, 200)), ('land', (236, 233, 225)), ('park', (189, 209, 160)), ('forest', (150, 181, 137)), ('water', (143, 184, 200)), ('major', (190, 188, 184)), ('express', (150, 146, 142))]:
    im[rasterize(list(gr[k]), shape, transform=tf, all_touched=k == 'express').astype(bool)] = col
Image.fromarray(im).resize((OW // PX, OH // PX), Image.LANCZOS).save(f'{OUT}/overview.png', optimize=True)
