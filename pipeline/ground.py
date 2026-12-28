"""Ground cover polygons, road markings, elevated decks, trees. Writes data/work/ground.pkl."""
import heapq
import json
import math
import pickle
from collections import defaultdict
import geopandas as gpd
import numpy as np
import shapely
import landmarks
from common import *

T = Terrain()
# material ids are shared with src/shaders.ts; higher draws on top
M = dict(land=1, abroad=2, grass=3, park=4, forest=5, sand=6, golf=7, wetland=8, pave=9, pitch=10, water=11, pool=12,
         runway=13, taxi=14, path=15, service=16, minor=17, major=18, express=19, rail=20,
         turf=21, pond=23, tidal=24)          # 21 and up are stacked by layer() in the shader
MARK, CROSS = 25, 26            # road surface with lane lines, and pedestrian crossings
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
    if n == 'water' and (t.get('intermittent') == 'yes' or t.get('tidal') == 'yes'): return 'tidal'
    if n == 'wetland' and t.get('wetland') in ('mangrove', 'tidalflat', 'mud'): return 'tidal'
    if n == 'water' and t.get('water') in ('lake', 'pond', 'basin') or u == 'basin': return 'pond'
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
TIDAL = shapely.STRtree(polys['tidal'])
def wet(g, name):
    """SLA draws creeks and old prawn ponds like open sea. OSM records which of them dry out."""
    k = TIDAL.query(g, predicate='intersects')
    if len(k) and shapely.area(shapely.intersection(shapely.union_all(TIDAL.geometries[k]), g)) > .35 * g.area: return 'tidal'
    if 'SWAMP' in name: return 'tidal'
    return 'pond' if any(w in name for w in ('POND', 'QUARRY', 'LAKE')) else 'water'
for g, f, name in zip(sla.geometry, sla.FOLDERPATH, sla.NAME.fillna('')):
    if f == 'Layers/Hydrographic': polys[wet(g, name)].append(g)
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

# --- lane lines. Each quad runs along one stretch of carriageway and carries what the shader needs to paint it:
# phase of the dashes (12 m cycle), lanes, half width, style, and stop lines at either end.
ONEWAY, TWOWAY, EXPRESS, PLAIN, TRACK, ZEBRA, SIGNAL = range(7)
def info(phase, lanes, half, style, stop=0): return np.uint32(int(phase / 12 * 256) & 255 | min(lanes, 15) << 8 | min(int(round(half * 16)), 255) << 12 | style << 20 | stop << 24)
def style(t, c, w):
    """Lanes and style for a way, or None when its real surface has no lines."""
    if c == 'rail': return 1, TRACK
    h = t.get('highway', '')
    try: n = int(float(t['lanes']))
    except (KeyError, ValueError): n = max(1, round(w / 3.5)) if c in ('express', 'major') else 0
    if c == 'service' or c == 'path' or n < 1: return 0, PLAIN
    if h in ('motorway', 'trunk'): return n, EXPRESS
    one = t.get('oneway') == 'yes' or h.endswith('_link')
    return n, ONEWAY if one else TWOWAY if n > 1 else PLAIN
RANK = dict(path=0, service=1, minor=2, major=3, express=4)
def width(t, c, w):
    try: w = max(w, float(t['lanes']) * 3.4 + .6) if c != 'path' else w
    except (KeyError, ValueError): pass
    try: w = float(t['width']) if 1 < float(t['width']) < 60 else w
    except (KeyError, ValueError): pass
    return w
hidden = lambda t: t.get('tunnel', 'no') != 'no' or t.get('indoor') == 'yes' or t.get('location') == 'underground' or str(t.get('layer', '0')).startswith('-')
isbridge = lambda t: t.get('bridge', 'no') != 'no'
nodes_ = [json.loads(n) for n in L.nodes]; coords = [shapely.get_coordinates(g) for g in L.geometry]
drive = [i for i, t in enumerate(lt) if t.get('highway') in RC and RC[t['highway']][0] != 'path' and not hidden(t)]
at_node = defaultdict(list)
for i in drive:
    c, w = RC[lt[i]['highway']]; w = width(lt[i], c, w)
    for k, n in enumerate(nodes_[i]): at_node[n].append((i, RANK[c], w / 2, 0 < k < len(nodes_[i]) - 1))
def gaps(i, c):
    """Distances along way i where its lines stop for a junction, with the half width to clear."""
    me = RANK[c]; link = lt[i]['highway'].endswith('_link'); d = np.r_[0, np.cumsum(np.hypot(*np.diff(coords[i], axis=0).T))]; out = []
    if len(d) != len(nodes_[i]): return out, d
    for k, n in enumerate(nodes_[i]):
        near = at_node[n]
        if len(near) < 2: continue
        end = k in (0, len(d) - 1)
        if len(near) == 2 and end and not any(q[3] for q in near): continue        # one road, split into two ways
        other = [q for q in near if q[0] != i and (q[1] >= me or me >= 2 and q[1] >= 2 and q[3]) and not (me == 4 and not link)]
        if other: out.append((d[k], max(q[2] for q in other) + 2.2))
    return out, d
signal = [g for g, t in zip(L.geometry, lt) if t.get('footway') == 'crossing' and t.get('crossing') == 'traffic_signals']
SIG = shapely.STRtree(signal)
def level_step(p):
    """Longest quad that still lies flat on the terrain here."""
    m = (p[1:] + p[:-1]) / 2; z = T(p[:, 0], p[:, 1]); return np.abs(T(m[:, 0], m[:, 1]) - (z[1:] + z[:-1]) / 2).max() < .04
def along(p, d, a, b, step):
    s = np.unique(np.r_[a, d[(d > a + .3) & (d < b - .3)], np.arange(a, b, step)[1:], b]); s = s[np.r_[True, np.diff(s) > .2]]
    return s, np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
def edges(q, half):
    """Left and right edges of a ribbon, mitred so that bends keep their width."""
    d = np.diff(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; a, b = np.r_[d[:1], d], np.r_[d, d[-1:]]
    m = a + b; m /= np.maximum(np.hypot(*m.T), 1e-6)[:, None]; k = 1 / np.clip((m * a).sum(1), .6, 1)
    n = np.c_[-m[:, 1], m[:, 0]] * (half * k)[:, None]; return q + n, q - n
mq, mi, mm = [], [], []          # quads (right a, right b, left b, left a), info, material
def paint(p, d, a, b, n, half, st, mat, stop=(0, 0)):
    if b - a < 1.5: return
    s, q = along(p, d, a, b, 30.)
    if not level_step(q): s, q = along(p, d, a, b, 8.)
    l, r = edges(q, half); e = len(s) - 1
    mq.append(np.stack([r[:-1], r[1:], l[1:], l[:-1]], 1)); mm.extend([mat] * e)
    mi.extend(info(v % 12, n, half, st, (stop[0] if k == 0 else 0) | (stop[1] if k == e - 1 else 0) << 1) for k, v in enumerate(s[:-1]))
for i, (p, t) in enumerate(zip(coords, lt)):
    if hidden(t) or isbridge(t): continue
    if t.get('footway') == 'crossing':
        st = ZEBRA if t.get('crossing') in ('zebra', 'uncontrolled', 'marked') else SIGNAL if t.get('crossing') == 'traffic_signals' else None
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        if st is not None and 3 < d[-1] < 60: paint(p, d, 0, d[-1], 1, 1.6, st, CROSS)
        continue
    h, r = t.get('highway'), t.get('railway')
    if h in RC: c, w = RC[h]; w = width(t, c, w)
    elif r in ('rail', 'light_rail', 'subway', 'narrow_gauge'): c, w = 'rail', 5.
    else: continue
    n, st = style(t, c, w)
    if st == PLAIN: continue
    if c == 'rail': g, d = [], np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    else: g, d = gaps(i, c)
    at_ = 0.; first = 0
    for u, k in sorted(g) + [(d[-1] + 1e9, 0)]:
        end = min(u - k, d[-1])
        lit = u < 1e8 and end > at_ and len(SIG.query(shapely.Point(np.interp(u, d, p[:, 0]), np.interp(u, d, p[:, 1])).buffer(32), predicate='intersects')) > 0
        paint(p, d, at_, end, n, w / 2, st, MARK, (first, int(lit))); at_ = max(u + k, at_); first = int(lit)
print('marking quads', len(mi))

# --- planted verges beside roads and lawns between flats, left out where the ground is paved over
paved = shapely.union_all([g for g, t in zip(A.geometry, at) if t.get('landuse') in ('commercial', 'retail', 'industrial', 'construction', 'railway', 'garages', 'landfill', 'brownfield') or t.get('aeroway') in ('aerodrome', 'apron')]); shapely.prepare(paved)
verge = [g.buffer(w / 2 + v, quad_segs=2, cap_style='flat') for (c, w), gs in ribbons.items() if c in ('express', 'major', 'minor') for v in [dict(express=8, major=5.5, minor=3)[c]] for g in gs]
verge = np.array(verge, dtype=object); verge = verge[~shapely.intersects(paved, verge)]
polys['turf'] = list(verge) + [g for g, t in zip(A.geometry, at) if t.get('landuse') == 'residential' or t.get('leisure') == 'golf_course']
print({k: len(v) for k, v in polys.items()}, 'bridges', len(bridges))

# --- elevated decks: rise from the ends that touch ground, at a limited grade, to 6 m per layer
adj, at_ground = defaultdict(list), set()
bset = {b[0] for b in bridges}
nl = nodes_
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
decks, piers = [], []      # (mat, 3 points, info) and (x, y, half, z0, z1)
CONCRETE, PARAPET = DECK_SIDE, 45
under = [g.buffer(width(t, *RC[t['highway']]) / 2 + 1.2, cap_style='flat') for g, t in zip(L.geometry, lt) if t.get('highway') in RC and RC[t['highway']][0] != 'path' and not isbridge(t) and not hidden(t)]
UNDER = shapely.STRtree(under)
SECOND = np.uint32(1 << 26)          # set on the second triangle of a painted quad, so the shader can tell its corners apart
def face(mat, a, b, c, d, w=0): decks.extend(((mat, (a, b, c), w), (mat, (a, c, d), w and w | SECOND)))
def pier(c, n, w, zg, zt):
    """A hammerhead: octagonal column under a crosshead that tapers out to carry the girder."""
    t = np.array([n[1], -n[0]]); r = .85 if w < 8 else 1.1; at = [0.] if w < 17 else [-w * .27, w * .27]; arm = w * .36 if len(at) == 1 else w * .2
    for o in at:
        q = c + n * o; ring = [q + r * (math.cos(k * math.pi / 4 + .39) * t + math.sin(k * math.pi / 4 + .39) * n) for k in range(8)]
        for k in range(8): a, b = ring[k], ring[(k + 1) % 8]; face(CONCRETE, (*a, zg - 1), (*b, zg - 1), (*b, zt), (*a, zt))
        piers.append((*q, r * .6, zg - 1, zt))                          # solid core, which walkers bump into
        lo = min(2.4, (zt - zg) * .4); P = lambda e, f, z: (*(q + n * e + t * f), z)
        for f in (-1, 1): face(CONCRETE, P(-r, f, zt - lo), P(r, f, zt - lo), P(arm, f, zt - .7), P(-arm, f, zt - .7)); face(CONCRETE, P(-arm, f, zt - .7), P(arm, f, zt - .7), P(arm, f, zt), P(-arm, f, zt))
        for e in (-1, 1): face(CONCRETE, P(e * r, -1, zt - lo), P(e * r, 1, zt - lo), P(e * arm, 1, zt - .7), P(e * arm, -1, zt - .7)); face(CONCRETE, P(e * arm, -1, zt - .7), P(e * arm, 1, zt - .7), P(e * arm, 1, zt), P(e * arm, -1, zt))
for i, c, w, layer in bridges:
    p = shapely.get_coordinates(L.geometry.iloc[i])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    if d[-1] < 1: continue
    z = np.array([min(lift.get(n, 99.), 6. * layer) for n in nl[i]])
    s = np.unique(np.r_[d, np.arange(0, d[-1], 15.)]); s = s[np.r_[True, np.diff(s) > .2]]
    q = np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
    # node limits are lower bounds on distance, so re-apply the grade between nodes
    gr = .045 if c == 'rail' else .07
    zz = np.minimum(np.min(z[None] + np.abs(s[:, None] - d[None]) * gr, axis=1), 6. * layer)
    gz = T(q[:, 0], q[:, 1]); k = min(5, len(gz))
    top = np.convolve(np.pad(gz, k // 2, mode='edge'), np.ones(k) / k, 'same')[k // 2:k // 2 + len(gz)] + zz + .15
    # box girder: thin wings either side of a deeper trough
    h = w / 2; depth = 1.9 if w > 6 else 1.5; sec = [(h, 0), (h, -.4), (h * .55, -.9), (h * .42, -depth), (-h * .42, -depth), (-h * .55, -.9), (-h, -.4), (-h, 0)]
    line = lambda o, dz: np.c_[edges(q, o)[0] if o >= 0 else edges(q, -o)[1], top + dz]
    ring = [line(o, dz) for o, dz in sec]; lt_, rt = ring[0], ring[-1]; n, st = style(lt[i], c, w)
    curb = 1.0 if c != 'rail' else .45; wall = []
    for sg in (1, -1): wall.append([line(sg * h, 0), line(sg * (h + .02), curb), line(sg * (h - .28), curb), line(sg * (h - .28), 0)])
    for a in range(len(s) - 1):
        b = a + 1; face(DECK_TOP[c], rt[a], rt[b], lt_[b], lt_[a], info(s[a] % 12, n, h, st))
        if zz[a] > .8 or zz[b] > .8:
            for u, v in zip(ring[:-1], ring[1:]): face(CONCRETE, u[a], v[a], v[b], u[b])
            for f in wall:
                for u, v in zip(f[:-1], f[1:]): face(PARAPET, u[a], u[b], v[b], v[a])
    for u in np.arange(17., d[-1] - 5, 32.):
        for o in (0, 6, -6, 11, -11):                                      # stand clear of the road below
            v = u + o
            if not 2 < v < d[-1] - 2: continue
            x = np.array([np.interp(v, s, q[:, 0]), np.interp(v, s, q[:, 1])])
            if len(UNDER.query(shapely.Point(x), predicate='intersects')): continue
            zt, zg = np.interp(v, s, top) - depth, float(T(*x))
            if zt - zg > 2.5:
                e = np.array([np.interp(v + .5, s, q[:, 0]), np.interp(v + .5, s, q[:, 1])]) - x; e /= max(np.hypot(*e), 1e-6); pier(x, np.array([-e[1], e[0]]), w, zg, zt)
            break
print('deck triangles', len(decks), 'piers', len(piers), 'max lift', max(b[3] for b in bridges) * 6)

# --- trees: mapped ones, mapped rows, canopy in mapped forest, and the street, park and estate planting that maps leave out.
# Species follow where each grows in Singapore. Columns: x, y, crown radius, species, height variation.
FOREST, RAIN, BROAD, PALM, MANGROVE, EMERGENT = range(6)
rng = np.random.default_rng(7)
nd_ = gpd.pd.read_parquet(f'{WORK}/nodes.parquet'); tag = [json.loads(s) for s in nd_.tags]; is_tree = np.array([t.get('natural') == 'tree' for t in tag])
tr = nd_[is_tree][['x', 'y']].values; palm = np.array([('palm' in json.dumps(t).lower()) for t, k in zip(tag, is_tree) if k])
rows = [shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(0, g.length, 9.))) for g, t in zip(L.geometry, lt) if t.get('natural') == 'tree_row']
B = gpd.read_parquet(f'{WORK}/buildings.parquet'); BT = shapely.STRtree(B.geometry.values[B.keep.values])
HARD = shapely.STRtree(np.concatenate([np.array(polys[k], dtype=object) for k in ('water', 'pond', 'express', 'major', 'minor', 'service', 'pave', 'rail', 'runway', 'taxi', 'pitch', 'pool')] + [np.array([L.geometry.iloc[i].buffer(w / 2 + 2) for i, _, w, _ in bridges], dtype=object)]
                                     + [np.array([g.buffer(16 if t.get('name') in landmarks.BRIDGES else 3) for g, t in zip(L.geometry, lt) if isbridge(t) and RC.get(t.get('highway'), '')[:1] == ('path',)], dtype=object)]))
def clear(p, keep_off=1.2):
    """Points on open ground: not in the road, in water, under a viaduct or in a building."""
    g = shapely.points(p); bad = np.zeros(len(p), bool)
    bad[HARD.query(shapely.buffer(g, keep_off, quad_segs=2), predicate='intersects')[0]] = True; bad[BT.query(shapely.buffer(g, 2.2, quad_segs=2), predicate='intersects')[0]] = True
    return ~bad & shapely.contains_xy(SG, p[:, 0], p[:, 1])
def room(p, r):
    """Shrink crowns that would grow into a building."""
    i, dist = BT.query_nearest(shapely.points(p), return_distance=True, all_matches=False); m = np.full(len(p), 99.); m[i[0]] = dist; return np.minimum(r, m * .9 + .8)
def grid(area, step, share):
    area = shapely.make_valid(area); shapely.prepare(area); x0, y0, x1, y1 = area.bounds; gx, gy = np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step))
    c = np.c_[gx.ravel(), gy.ravel()] + rng.uniform(-step * .45, step * .45, (gx.size, 2)); c = c[rng.random(len(c)) < share]
    return c[shapely.contains_xy(area, c[:, 0], c[:, 1])]
wood = shapely.intersection(shapely.union_all(polys['forest']), SG); wet_ = shapely.intersection(shapely.union_all(polys['tidal']), SG)
def slope(p, e=20.): return np.hypot(T(p[:, 0] + e, p[:, 1]) - T(p[:, 0] - e, p[:, 1]), T(p[:, 0], p[:, 1] + e) - T(p[:, 0], p[:, 1] - e)) / (2 * e)
fc = grid(wood, 14., 1.); fc = fc[clear(fc, .3)]; fc = fc[rng.random(len(fc)) > (slope(fc) - .55) * 3]          # quarry walls stay bare
fc = fc[~shapely.contains_xy(wet_, fc[:, 0], fc[:, 1])]
mg = grid(shapely.buffer(wet_, 9), 8.5, .62); mg = mg[clear(mg, .3)]
park = shapely.difference(shapely.union_all(polys['park'] + polys['grass'] + polys['golf']), shapely.union_all([wood, wet_])); pk = grid(park, 21., .55); pk = pk[clear(pk)]
estate = shapely.union_all([g for g, t in zip(A.geometry, at) if t.get('landuse') == 'residential']); es = grid(estate, 24., .5); es = es[clear(es, 1.5)]
street, wide = [], []
for (c, w), gs in ribbons.items():
    if c not in ('express', 'major', 'minor'): continue
    gap, off = dict(express=(15., 5.5), major=(14., 3.8), minor=(19., 2.4))[c]
    for g in gs:
        if g.length < 25: continue
        u = np.arange(8, g.length - 6, gap); u = u + rng.uniform(-2.5, 2.5, len(u)); a, b = [shapely.get_coordinates(shapely.line_interpolate_point(g, u + e)) for e in (0, .5)]
        t = b - a; t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]
        for sg in (1, -1): street.append(a + n * sg * (w / 2 + off)); wide.append(np.full(len(a), c != 'minor'))
street, wide = np.concatenate(street), np.concatenate(wide); k = clear(street, 1.4); street, wide = street[k], wide[k]
k = rng.random(len(street)) < np.where(shapely.contains_xy(paved, street[:, 0], street[:, 1]), .45, .85); street, wide = street[k], wide[k]
cell = np.unique(np.floor(street / 7).astype(int), axis=0, return_index=True)[1]; street, wide = street[cell], wide[cell]    # opposite verges of a dual carriageway meet
shore = shapely.buffer(shapely.boundary(SG), 130); shapely.prepare(shore)
def made(p, r, sp): return np.c_[p, r, sp, rng.uniform(0, 1, len(p))]
u = lambda a, b, n: rng.uniform(a, b, len(n))
def mixed(p, small):
    q = rng.random(len(p)); near = shapely.contains_xy(shore, p[:, 0], p[:, 1]); sp = np.where(q < np.where(near, .5, .14), PALM, np.where(q > (.93 if small else .7), RAIN, BROAD))
    return made(p, room(p, np.where(sp == PALM, u(2.4, 3.2, p), np.where(sp == RAIN, u(7, 11, p), u(3, 4.8, p)))), sp)
known = np.concatenate([tr, *rows]); kp = np.r_[palm, np.zeros(len(known) - len(tr), bool)]
sp = np.where(wide & (rng.random(len(street)) < .72), RAIN, np.where(rng.random(len(street)) < .1, PALM, BROAD))
fr = u(5.5, 9, fc); fs = np.where(rng.random(len(fc)) < .07, EMERGENT, FOREST)
trees = np.concatenate([made(known, room(known, np.where(kp, u(2.4, 3.2, known), u(3.4, 5.4, known))), np.where(kp, PALM, BROAD)), made(fc, np.where(fs == EMERGENT, fr + 1.5, fr), fs), made(mg, u(3, 4.8, mg), np.full(len(mg), MANGROVE)),
                        mixed(pk, False), mixed(es, True), made(street, room(street, np.where(sp == RAIN, u(7.5, 11, street), np.where(sp == PALM, u(2.4, 3.1, street), u(3.4, 5.2, street)))), sp)])
trees = trees[trees[:, 2] > 1.6]
print('trees mapped', len(known), 'forest', len(fc), 'mangrove', len(mg), 'parks', len(pk), 'estates', len(es), 'streets', len(street))
pickle.dump(dict(polys={k: np.array(v, dtype=object) for k, v in polys.items()}, M=M, decks=decks, piers=piers, trees=trees, SG=SG, marks=(np.concatenate(mq), np.array(mi, 'u4'), np.array(mm))), open(f'{WORK}/ground.pkl', 'wb'))
