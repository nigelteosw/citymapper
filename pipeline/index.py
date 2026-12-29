"""Search index, map labels, terrain grid and the tile manifest."""
import gzip
import json
import re
import geopandas as gpd
import numpy as np
import osmium
import pandas as pd
import shapely
from common import *

T = Terrain()
S, seen = [], set()
def add(name, sub, x, y, typ, rank, z=0):
    name = re.sub(r"'S\b", "'s", name)            # str.title() capitalises after an apostrophe
    k = (name.lower(), sub.lower(), int(x // 150), int(y // 150))
    if name and k not in seen:
        seen.add(k); S.append([name, sub, round(float(x)), round(float(y)), typ, rank, round(float(T(x, y) + z))])

ex = gpd.read_file(f'{RAW}/mrt_exits.geojson').to_crs(CRS)
ex['n'] = ex.STATION_NA.str.replace(r' (MRT|LRT) STATION$', '', regex=True).str.title()
CODES = {'CC9': 'Paya Lebar', 'CC30': 'Keppel', 'CC31': 'Cantonment', 'CC32': 'Prince Edward Road', 'DT4': 'Hume', 'DT18': 'Telok Ayer', 'DT36': 'Xilin', 'DT37 / TE31': 'Sungei Bedok', 'TE30': 'Bedok South', 'NE18': 'Punggol Coast'}
ex['n'] = [CODES.get(n.upper(), n) for n in ex.n]   # LTA files some newer exits under the line code
nd = pd.read_parquet(f'{WORK}/nodes.parquet')
stn = []                                        # (x, y, tags) of rail stations and stops that carry a line code. Many are mapped as outlines
for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.KeyFilter('railway')):
    t = dict(o.tags)
    if t['railway'] not in ('station', 'stop', 'halt') or not re.search(r'[A-Z]{2}\d', t.get('ref', '')): continue
    p = o if o.is_node() else next((n for n in o.nodes if n.location.valid()), None)
    if p is not None: stn.append((*to_svy.transform(p.lon, p.lat), t))
SX = np.array([s[:2] for s in stn])
def codes(n, x, y):
    """Line codes such as NS26 EW14, from the OSM station of that name."""
    d = np.hypot(*(SX - [x, y]).T); same = [i for i in np.argsort(d)[:12] if d[i] < 700 and stn[i][2].get('name:en', stn[i][2].get('name', '')).lower().replace('-', ' ') == n.lower().replace('-', ' ')]
    return ' '.join(dict.fromkeys(c for i in same for c in re.findall(r'\b[A-Z]{2}\d+\b', stn[i][2]['ref'])))
ex['k'] = np.where(ex.STATION_NA.str.contains('LRT'), 'LRT station', 'MRT station')
for (n, k), g in ex.groupby(['n', 'k']): x, y = g.geometry.x.mean(), g.geometry.y.mean(); add(n, ', '.join(v for v in (k, codes(n, x, y)) if v), x, y, 'station', 6, 12)
sub = gpd.read_file(f'{RAW}/subzones.geojson').to_crs(CRS); sub['geometry'] = sub.make_valid()
for n, g in sub.dissolve('PLN_AREA_N').iterrows(): p = g.geometry.representative_point(); add(n.title(), 'Planning area', p.x, p.y, 'area', 10, 40)
for r in sub.itertuples(): p = r.geometry.representative_point(); add(r.SUBZONE_N.title(), 'Subzone, ' + r.PLN_AREA_N.title(), p.x, p.y, 'subzone', 4, 25)
isl = gpd.read_file(f'{WORK}/coast.gpkg'); isl = isl[isl.NAME.fillna('').str.match('PULAU |SENTOSA') & (isl.area > 3e5)]
for n, g in isl.dissolve('NAME').iterrows(): p = g.geometry.representative_point(); add(n.title(), 'Island', p.x, p.y, 'subzone', 5, 40)
B = gpd.read_parquet(f'{WORK}/buildings.parquet'); B = B[B.keep | (B.src == 'osm')]
# schools by their full name, on their grounds; the map labels those still open
sch = gpd.read_file(f'{WORK}/schools.gpkg'); SK = {}
for r in sch.itertuples():
    p = r.geometry.representative_point(); SK.setdefault(r.name.lower(), []).append(r.geometry)
    add(r.name, ', '.join(v for v in (r.level, r.address, r.postal) if v), p.x, p.y, 'place' if r.status == 'former' else 'school', {'former': 1, 'other': 2.8, 'moe': 3}[r.status], 15)
def known(n, x, y): return any(g.distance(shapely.Point(x, y)) < 150 for g in SK.get(n.lower(), []))
c = shapely.get_coordinates(shapely.centroid(B.geometry.values))
for r, (x, y) in zip(B.itertuples(), c):
    t = json.loads(r.t); n = t.get('name:en') or t.get('name') or ''
    adr = f"{r.blk or t.get('addr:housenumber', '')} {r.street or t.get('addr:street', '')}".strip()
    pc = r.postal if r.postal not in ('nan', 'None', '') else t.get('addr:postcode', '')
    sb = ', '.join(v for v in (adr, pc) if v)
    lm = bool('wikidata' in t or t.get('tourism') in ('attraction', 'museum')) and r.src != 'hdb'
    if n and not known(n, x, y): add(n, sb or r.kind.title(), x, y, 'landmark' if lm else 'building', ((5 if 'wikidata' in t else 4) + min(r.h, 280) / 100 + 3 * ('wikidata' in t and t.get('tourism', 'hotel') != 'hotel')) if lm else 2 + min(r.h, 280) / 140, r.h)
    if r.src in ('hdb', 'hdbuc') and adr and r.blk: add(('Blk ' if not n else 'Blk ') + adr, f'HDB{", " + pc if pc else ""}', x, y, 'hdb', 0, r.h)
from models import landmarks
import pickle, os, zlib
gr = pickle.load(open(f'{WORK}/ground.pkl', 'rb'))
for n, year, where, x, y, _ in landmarks.bridges(pickle.load(open(f'{WORK}/street.pkl', 'rb'))['named'], T): add(n, where, x, y, 'landmark', 5, 12)
sg = shapely.buffer(shapely.union_all(sub.geometry.values), 50); shapely.prepare(sg)
for r in nd.itertuples():
    t = json.loads(r.tags); n = t.get('name:en') or t.get('name')
    if not n or not shapely.contains_xy(sg, r.x, r.y) or known(n, r.x, r.y): continue
    if t.get('tourism') in ('attraction', 'museum', 'viewpoint') or t.get('natural') == 'peak': add(n, (t.get('tourism') or 'peak').title(), r.x, r.y, 'landmark', 5.2 if t.get('natural') == 'peak' else 4, 5)
    elif t.get('amenity') in ('school', 'hospital', 'place_of_worship', 'food_court', 'marketplace') or t.get('shop') == 'mall': add(n, (t.get('amenity') or 'mall').replace('_', ' ').title(), r.x, r.y, 'place', 1, 5)
S.sort(key=lambda r: -r[5])
open(f'{OUT}/search.bin', 'wb').write(gzip.compress(json.dumps(S, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0))
open(f'{OUT}/terrain.bin', 'wb').write(gzip.compress(np.round((T.h + 60) * 100).clip(0, 65535).astype('<u2').tobytes(), 9, mtime=0))
m = json.load(open(f'{WORK}/levels.json')); raw = json.load(open(f'{RAW}/manifest.json'))
raw['osm.pbf']['updated'] = osmium.io.Reader(f'{RAW}/osm.pbf').header().get('osmosis_replication_timestamp')
d = lambda k: pd.to_datetime(raw[k]['updated']).strftime('%-d %b %Y')
v = B[B.keep]; 
m |= dict(cell=CELL, gw=GW, gh=GH, totals=np.array([t['n'] for t in m['tiles']]).sum(0).tolist(),
          heightSources=[int((v.s == i).sum()) for i in range(5)],
          sources=[['LTA bus stops', '4 Oct 2026'], ['HDB building outlines', d('hdb_buildings.geojson')], ['HDB storeys and years', d('hdb_property.csv')], ['HDB construction sites', d('hdb_construction.geojson')], ['SLA coastline, water, contours', d('sla_polygons.geojson')],
                   ['LTA kerbs', d('lta_kerb.geojson')], ['LTA lane markings, flyovers and tunnels', d('lta_marking.geojson')], ['LTA station exits', d('mrt_exits.geojson')], ['MOE school list', d('schools.csv')], ['OpenStreetMap', d('osm.pbf')], ['Overture Maps gap filling', pd.to_datetime(open(f'{RAW}/overture.txt').read()[:10]).strftime('%-d %b %Y')], ['Google Open Buildings heights', '30 Jun 2023']])
m['v'] = f"{zlib.crc32(b''.join(open(f'{OUT}/{f}.bin', 'rb').read() for f in ('search', 'terrain'))):08x}"
json.dump(m, open(f'{OUT}/manifest.next', 'w'), separators=(',', ':')); os.replace(f'{OUT}/manifest.next', f'{OUT}/manifest.json')
print(len(S), 'search entries', S[:3], m['totals'], m['sources'])

# overview map: 100 m wide pixels / 0.5 = 50 m per pixel, north up
from PIL import Image
from rasterio.features import rasterize
import rasterio
OX, OY, OW, OH, PX = 2000, 20000, 52000, 31000, 50
gr = gr['polys']
tf = rasterio.Affine(PX / 2, 0, OX, 0, -PX / 2, OY + OH); shape = (OH * 2 // PX, OW * 2 // PX)
im = np.full((*shape, 3), (143, 184, 200), 'u1')
for k, col in [('abroad', (206, 208, 200)), ('land', (236, 233, 225)), ('park', (189, 209, 160)), ('forest', (150, 181, 137)), ('tidal', (163, 176, 146)), ('pond', (143, 184, 200)), ('water', (143, 184, 200)), ('major', (190, 188, 184)), ('express', (150, 146, 142))]:
    im[rasterize(list(gr[k]), shape, transform=tf, all_touched=k == 'express').astype(bool)] = col
Image.fromarray(im).resize((OW // PX, OH // PX), Image.LANCZOS).save(f'{OUT}/overview.png', optimize=True)
