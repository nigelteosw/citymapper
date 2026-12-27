"""Ground cover polygons, elevated decks, trees. Writes data/work/ground.pkl."""
import heapq
import json
import pickle
from collections import defaultdict
import geopandas as gpd
import numpy as np
import shapely
from common import *

T = Terrain()
# material ids are shared with src/shaders.ts; higher draws on top
M = dict(land=1, abroad=2, grass=3, park=4, forest=5, sand=6, golf=7, wetland=8, pave=9, pitch=10, water=11, pool=12,
         runway=13, taxi=14, path=15, service=16, minor=17, major=18, express=19, rail=20)
DECK_TOP = {'express': 32, 'major': 33, 'minor': 34, 'service': 34, 'path': 35, 'rail': 36}
DECK_SIDE = 37

A = gpd.read_parquet(f'{WORK}/areas.parquet'); at = [json.loads(s) for s in A.tags]
L = gpd.read_parquet(f'{WORK}/lines.parquet'); lt = [json.loads(s) for s in L.tags]
coast = gpd.read_file(f'{WORK}/coast.gpkg')
sla = gpd.read_file(f'{RAW}/sla_polygons.geojson').to_crs(CRS)
sla['geometry'] = shapely.make_valid(shapely.force_2d(sla.geometry.values))
abroad = coast.NAME.fillna('').str.contains('MALAYSIA|INDONESIA')
polys = defaultdict(list)
polys['land'] = list(coast.geometry[~abroad]); polys['abroad'] = list(coast.geometry[abroad])
LAND = shapely.union_all(coast.geometry.values)
SG = shapely.union_all(polys['land']); shapely.prepare(SG)

def amat(t):
    n, u, l, a = (t.get(k) for k in ('natural', 'landuse', 'leisure', 'aeroway'))
    if t.get('location') == 'underground' or str(t.get('layer', 0)).startswith('-') and n != 'water': return
    if n in ('water', 'bay') or t.get('waterway') in ('riverbank', 'dock') or u in ('reservoir', 'basin'): return 'water'
    if l == 'swimming_pool': return 'pool'
    if l in ('pitch', 'track'): return 'pitch'
    if l == 'golf_course': return 'golf'
    if n in ('wood',) or u == 'forest': return 'forest'
    if n in ('scrub', 'heath', 'grassland') or u in ('grass', 'meadow', 'village_green', 'recreation_ground', 'cemetery', 'orchard', 'farmland', 'plant_nursery'): return 'grass'
    if n in ('wetland', 'mud'): return 'wetland'
    if n in ('sand', 'beach', 'shoal'): return 'sand'
    if l in ('park', 'garden', 'nature_reserve', 'dog_park'): return 'park'
    if a == 'runway': return 'runway'
    if a in ('taxiway',): return 'taxi'
    if a in ('apron', 'helipad') or t.get('man_made') == 'pier' or (t.get('highway') == 'pedestrian') or t.get('amenity') == 'parking' and t.get('parking', 'surface') == 'surface' and 'building' not in t: return 'pave'
for g, t in zip(A.geometry, at):
    m = amat(t)
    if m: polys[m].append(g)
for g, f in zip(sla.geometry, sla.FOLDERPATH):
    if f == 'Layers/Hydrographic': polys['water'].append(g)
    elif f == 'Layers/Parks_NaturalReserve': polys['park'].append(g)

RC = {'motorway': ('express', 14), 'trunk': ('express', 11), 'motorway_link': ('express', 7), 'trunk_link': ('express', 7),
      'primary': ('major', 10.5), 'secondary': ('major', 9), 'primary_link': ('major', 6.5), 'secondary_link': ('major', 6), 'tertiary': ('minor', 8), 'tertiary_link': ('minor', 6),
      'residential': ('minor', 6.5), 'unclassified': ('minor', 6.5), 'living_street': ('minor', 5.5), 'busway': ('minor', 7), 'raceway': ('major', 12), 'road': ('minor', 6),
      'service': ('service', 4.2), 'track': ('path', 3), 'pedestrian': ('path', 5), 'footway': ('path', 2), 'path': ('path', 1.6), 'cycleway': ('path', 2.6), 'steps': ('path', 2.2), 'bridleway': ('path', 2)}
ribbons, bridges = defaultdict(list), []
for i, (g, t) in enumerate(zip(L.geometry, lt)):
    h, r = t.get('highway'), t.get('railway')
    if t.get('tunnel', 'no') not in ('no',) or t.get('indoor') == 'yes' or t.get('location') == 'underground': continue
    try: layer = float(t.get('layer', 0))
    except ValueError: layer = 0
    if layer < 0: continue
    if h in RC:
        c, w = RC[h]
        try: w = max(w, float(t['lanes']) * 3.4 + .6) if c != 'path' else w
        except (KeyError, ValueError): pass
        try: w = float(t['width']) if 1 < float(t['width']) < 60 else w
        except (KeyError, ValueError): pass
        if h == 'footway' and t.get('footway') in ('crossing',): continue
    elif r in ('rail', 'light_rail', 'subway', 'monorail', 'narrow_gauge'): c, w = 'rail', 5.0 if r != 'monorail' else 2
    elif t.get('aeroway') == 'runway': c, w = 'runway', 60
    elif t.get('aeroway') == 'taxiway': c, w = 'taxi', 23
    elif t.get('waterway') in ('river', 'canal') and 'width' in t:
        try: polys['water'].append(g.buffer(float(t['width']) / 2, cap_style='flat'))
        except ValueError: pass
        continue
    else: continue
    if t.get('bridge', 'no') != 'no' and c == 'path': continue      # street.py builds these
    if t.get('bridge', 'no') != 'no' and c not in ('runway', 'taxi'): bridges.append((i, c, w, max(layer, 1)))
    else: ribbons[(c, round(w, 1))].append(g)
for (c, w), gs in ribbons.items():
    polys[c] += list(shapely.buffer(np.array(gs), w / 2, quad_segs=2, cap_style='round'))
print({k: len(v) for k, v in polys.items()}, 'bridges', len(bridges))

# --- elevated decks: rise from the ends that touch ground, at a limited grade, to 6 m per layer
adj, at_ground = defaultdict(list), set()
bset = {b[0] for b in bridges}
nl = [json.loads(s) for s in L.nodes]
deck_nodes = {n for i in bset for n in (nl[i][0], nl[i][-1])}
for i in range(len(L)):
    if i in bset: continue
    if any(k in lt[i] for k in ('highway', 'railway')): at_ground.update(deck_nodes.intersection(nl[i]))
xy = {}
for i, c, w, layer in bridges:
    p = shapely.get_coordinates(L.geometry.iloc[i]); n = nl[i]
    if len(p) != len(n): n = nl[i] = [(i, k) for k in range(len(p))]
    d = np.hypot(*np.diff(p, axis=0).T)
    gr = .045 if c == 'rail' else .07 if c != 'path' else .5
    for a, b, s, u, v in zip(n[:-1], n[1:], d, p[:-1], p[1:]):
        adj[a].append((b, s * gr)); adj[b].append((a, s * gr)); xy[a], xy[b] = u, v
lift, pq = {}, [(0., n) for n in at_ground if n in adj]
pq = [(0., str(n), n) for _, n in pq]; heapq.heapify(pq)
while pq:
    d, _, n = heapq.heappop(pq)
    if n in lift: continue
    lift[n] = d
    if d > 40: continue
    for m, c in adj[n]:
        if m not in lift: heapq.heappush(pq, (d + c, str(m), m))
UP = np.array([0, 0, .9])   # parapet
decks, piers = [], []      # (mat, 3 points) and (x, y, half, z0, z1)
for i, c, w, layer in bridges:
    p = shapely.get_coordinates(L.geometry.iloc[i])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    if d[-1] < 1: continue
    z = np.array([min(lift.get(n, 99.), 6. * layer) for n in nl[i]])
    s = np.unique(np.r_[d, np.arange(0, d[-1], 15.)]); s = s[np.r_[True, np.diff(s) > .2]]
    q = np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
    # node limits are lower bounds on distance, so re-apply the grade between nodes
    gr = .045 if c == 'rail' else .07 if c != 'path' else .5
    zz = np.minimum(np.min(z[None] + np.abs(s[:, None] - d[None]) * gr, axis=1), 6. * layer)
    gz = T(q[:, 0], q[:, 1]); k = min(5, len(gz))
    top = np.convolve(np.pad(gz, k // 2, mode='edge'), np.ones(k) / k, 'same')[k // 2:k // 2 + len(gz)] + zz + .15
    tng = np.gradient(q, axis=0); tng /= np.maximum(np.hypot(*tng.T), 1e-6)[:, None]
    nrm = np.c_[-tng[:, 1], tng[:, 0]] * w / 2
    l, r = q + nrm, q - nrm
    th = .5 if c == 'path' else 1.4
    lt_, rt, lb, rb = np.c_[l, top], np.c_[r, top], np.c_[l, top - th], np.c_[r, top - th]
    for a in range(len(s) - 1):
        b = a + 1
        decks += [(DECK_TOP[c], (rt[a], rt[b], lt_[b])), (DECK_TOP[c], (rt[a], lt_[b], lt_[a]))]
        if zz[a] > .8 or zz[b] > .8:
            decks += [(DECK_SIDE, (rb[a], rb[b], rt[b])), (DECK_SIDE, (rb[a], rt[b], rt[a])), (DECK_SIDE, (lb[b], lb[a], lt_[a])), (DECK_SIDE, (lb[b], lt_[a], lt_[b])),
                      (DECK_SIDE, (lb[a], rb[b], rb[a])), (DECK_SIDE, (lb[a], lb[b], rb[b]))]
            if c != 'rail': decks += [(DECK_SIDE, (e[a], e[b], e[b] + UP)) for e in (lt_, rt)] + [(DECK_SIDE, (e[a], e[b] + UP, e[a] + UP)) for e in (lt_, rt)]
    if c != 'path':
        for u in np.arange(17., d[-1] - 5, 35.):
            zt, zg = np.interp(u, s, top) - th, np.interp(u, s, gz)
            if zt - zg > 2.5: piers.append((np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1]), 1.0 if w > 6 else .7, zg - 1, zt))
print('deck triangles', len(decks), 'piers', len(piers), 'max lift', max(b[3] for b in bridges) * 6)

# --- trees: mapped ones, mapped rows every 8 m, and canopy scattered in mapped forest
rng = np.random.default_rng(7)
nd_ = gpd.pd.read_parquet(f'{WORK}/nodes.parquet')
tr = nd_[[json.loads(s).get('natural') == 'tree' for s in nd_.tags]][['x', 'y']].values
rows = [shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(0, g.length, 8.))) for g, t in zip(L.geometry, lt) if t.get('natural') == 'tree_row']
wood = shapely.intersection(shapely.union_all(polys['forest']), SG)
hard = shapely.union_all(np.concatenate([np.array(polys[k], dtype=object) for k in ('water', 'express', 'major', 'minor', 'service', 'pave', 'rail')]))
wood = shapely.difference(wood, hard); shapely.prepare(wood)
step = 16.
gx, gy = np.meshgrid(np.arange(2000, 58000, step), np.arange(15000, 51000, step))
c = np.c_[gx.ravel(), gy.ravel()] + rng.uniform(-step * .45, step * .45, (gx.size, 2))
c = c[shapely.contains_xy(wood, c[:, 0], c[:, 1])]
trees = np.concatenate([tr, *rows, c])
size = np.r_[rng.uniform(3.2, 5, len(trees) - len(c)), rng.uniform(6.5, 10.5, len(c))]
print('trees mapped', len(tr), 'rows', sum(map(len, rows)), 'forest canopy', len(c))
pickle.dump(dict(polys={k: np.array(v, dtype=object) for k, v in polys.items()}, M=M, decks=decks, piers=piers, trees=np.c_[trees, size], SG=SG), open(f'{WORK}/ground.pkl', 'wb'))
