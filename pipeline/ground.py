"""Ground cover polygons, road markings, elevated decks, trees. Writes data/work/ground.pkl."""
import json
import pickle
from collections import defaultdict
import geopandas as gpd
import numpy as np
import shapely
import shapely.ops
from roads import bores
from roads import islands, paving
import sites
from roads import decks as D
from roads import markings
from roads import taxiways
import parking
from common import *
from roads.network import RANK, RC, Network, check, hidden, isbridge, kind, width

T = Terrain()
# material ids are shared with src/engine/shaders.ts; higher draws on top
M = dict(land=1, abroad=2, grass=3, park=4, forest=5, sand=6, golf=7, wetland=8, pave=9, pitch=10, water=11, pool=12,
         runway=13, taxi=14, path=15, service=16, minor=17, major=18, express=19, rail=20,
         turf=21, rubber=22, pond=23, tidal=24)          # 21 and up are stacked by layer() in the shader
MARK, CROSS = 25, 26            # road surface with lane lines, and pedestrian crossings

A = gpd.read_parquet(f'{WORK}/areas.parquet'); at = [json.loads(s) for s in A.tags]
L, lt, nodes_, BORES = bores.load(WORK)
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
    if l in ('playground', 'fitness_station') and 'building' not in t: return 'rubber'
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

NET = Network(L, lt, nodes_, T, BORES); print('network', check(NET))
def level_parts(i):
    """Stretches of way i that stay on the ground."""
    if i not in NET.ways: return [(0., L.geometry.iloc[i].length)]
    end = NET.ways[i][0][-1]; at_ = 0.; out = []
    for a, b in sorted(NET.raised(i) + NET.sunk(i)) + [(end, end)]:
        if a - at_ > .5: out.append((at_, a))
        at_ = max(at_, b)
    return out
ribbons, fitted = defaultdict(list), defaultdict(list)            # guessed widths, and roads measured to their kerbs
for i, (g, t) in enumerate(zip(L.geometry, lt)):
    if hidden(t): continue
    if k := kind(t):
        c, w = k
        if c == 'path' and (t.get('footway') == 'crossing' or isbridge(t)): continue      # painted below, or built by walkways.py
    elif t.get('aeroway') == 'runway': c, w = 'runway', 60
    elif t.get('aeroway') == 'taxiway': c, w = 'taxi', 23
    elif t.get('waterway') in ('river', 'canal') and 'width' in t:
        try: polys['water'].append(g.buffer(float(t['width']) / 2, cap_style='flat'))
        except ValueError: pass
        continue
    else: continue
    parts = level_parts(i); whole = len(parts) == 1 and parts[0][1] - parts[0][0] > g.length - .1
    if i in NET.K.sides: s_ = NET.K.strips(i, parts); polys[c] += s_; fitted[c].append((i, parts, s_)); continue
    ribbons[(c, round(w, 1))] += [g] if whole else [shapely.ops.substring(g, a, b) for a, b in parts]
for (c, w), gs in ribbons.items():
    polys[c] += list(shapely.buffer(np.array(gs), w / 2, quad_segs=2, cap_style='round'))
paving.lay(NET, polys, level_parts, islands.loops(NET, level_parts))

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
coords = NET.xy
drive = [i for i, t in enumerate(lt) if i in NET.ways and NET.cls[i] != 'rail']           # tunnels too
at_node = defaultdict(list)
for i in drive:
    c, w = RC[lt[i]['highway']]; w = width(lt[i], c, w)
    for k, n in enumerate(nodes_[i]): at_node[n].append((i, RANK[c], w / 2, 0 < k < len(nodes_[i]) - 1))
def gaps(i, c):
    """Distances along way i where its lines stop for a junction, with the half width to clear."""
    me = RANK[c]; link = lt[i]['highway'].endswith('_link'); d = np.r_[0, np.cumsum(np.hypot(*np.diff(coords[i], axis=0).T))]; out = []
    if len(d) != len(nodes_[i]): return out, d
    near_ = lambda n: all(NET.K.planned(q[0]) for q in at_node[n]) and i in NET.K.sides and NET.K.planned(i)      # lanes run on through where an exit parts in a tunnel
    for k, n in enumerate(nodes_[i]):
        near = at_node[n]
        if len(near) < 2 or near_(n): continue
        end = k in (0, len(d) - 1)
        if len(near) == 2 and end and not any(q[3] for q in near): continue        # one road, split into two ways
        other = [q for q in near if q[0] != i and (q[1] >= me or me >= 2 and q[1] >= 2 and q[3]) and not (me == 4 and not link)]
        if other: out.append((d[k], max(q[2] for q in other) + 2.2))
    return out, d
signal = [g for g, t in zip(L.geometry, lt) if t.get('footway') == 'crossing' and t.get('crossing') == 'traffic_signals']
SIG = shapely.STRtree(signal)
def height(i, n):
    d, _, _, h = NET.ways[i]; h = h + NET.deep[i]; return float(np.interp(shapely.line_locate_point(L.geometry.iloc[i], shapely.Point(coords[i][nodes_[i].index(n)])), d, h))
def along(p, d, a, b, step):
    s = np.unique(np.r_[a, d[(d > a + .3) & (d < b - .3)], np.arange(a, b, step)[1:], b]); s = s[np.r_[True, np.diff(s) > .2]]
    return s, np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
def edges(q, half):
    """Left and right edges of a ribbon, mitred so that bends keep their width."""
    d = np.diff(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; a, b = np.r_[d[:1], d], np.r_[d, d[-1:]]
    m = a + b; m /= np.maximum(np.hypot(*m.T), 1e-6)[:, None]; k = 1 / np.clip((m * a).sum(1), .6, 1)
    n = np.c_[-m[:, 1], m[:, 0]] * (half * k)[:, None]; return q + n, q - n
mq, mi, mm, mw = [], [], [], []          # quads (right a, right b, left b, left a), info, material
def level_step(q, half):
    """Whether quads this long still lie flat on the terrain, down the middle and along both edges."""
    for p in (q, *edges(q, half)):
        m = (p[1:] + p[:-1]) / 2; z = T(p[:, 0], p[:, 1])
        if np.abs(T(m[:, 0], m[:, 1]) - (z[1:] + z[:-1]) / 2).max() > .04: return False
    return True
def paint(p, d, a, b, n, half, st, mat, stop=(0, 0), way=None):
    if b - a < 1.5: return
    if way in NET.K.sides:                                          # follows the kerbs: cut where the width or the middle changes
        u = NET.K.sides[way][0]; u = np.r_[a, u[(u > a + 1) & (u < b - 1)], b]; x, y = along(p, d, a, b, 30.); o, h = NET.K.lane(way, u); keep = [0]
        for k in range(1, len(u) - 1):
            j = keep[-1]; f = (u[j + 1:k + 1] - u[j]) / (u[k + 1] - u[j])
            if u[k + 1] - u[j] > 30 or max(np.abs(e[j + 1:k + 1] - e[j] - f * (e[k + 1] - e[j])).max() for e in (o, h)) > .12: keep.append(k)
        s = np.unique(np.r_[x, u[keep], b]); s = s[np.r_[True, np.diff(s) > .3]]; s[-1] = b
        for turn in range(2):
            q, nrm = NET.K.line(way, s); o, h = NET.K.lane(way, s); q = q + nrm * o[:, None]
            if turn or level_step(q, h): break
            s = np.unique(np.r_[s, np.arange(a, b, 8.)[1:]]); s = s[np.r_[True, np.diff(s) > .3]]; s[-1] = b
        l, r = edges(q, h); e = len(s) - 1; h = (h[:-1] + h[1:]) / 2
        mq.append(np.stack([r[:-1], r[1:], l[1:], l[:-1]], 1)); mm.extend([mat] * e); mw.extend([way] * e)
        mi.extend(info(v % 12, n, h[k], st, (stop[0] if k == 0 else 0) | (stop[1] if k == e - 1 else 0) << 1) for k, v in enumerate(s[:-1])); return
    s, q = along(p, d, a, b, 30.)
    if not level_step(q, half): s, q = along(p, d, a, b, 8.)
    l, r = edges(q, half); e = len(s) - 1
    mq.append(np.stack([r[:-1], r[1:], l[1:], l[:-1]], 1)); mm.extend([mat] * e); mw.extend([-2 if st == SIGNAL else -1] * e)
    mi.extend(info(v % 12, n, half, st, (stop[0] if k == 0 else 0) | (stop[1] if k == e - 1 else 0) << 1) for k, v in enumerate(s[:-1]))
for i, (p, t) in enumerate(zip(coords, lt)):
    if hidden(t) or isbridge(t) and kind(t) and kind(t)[0] == 'path': continue
    if t.get('footway') == 'crossing':
        st = ZEBRA if t.get('crossing') in ('zebra', 'uncontrolled', 'marked') else SIGNAL if t.get('crossing') == 'traffic_signals' else None
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        if any(height(j, n) > .3 for n in nodes_[i] for j, *_ in at_node[n]): continue      # the road climbs away here
        if st is not None and 3 < d[-1] < 60: paint(p, d, 0, d[-1], 1, 1.6, st, CROSS)
        continue
    if i not in NET.ways or t.get('railway') == 'monorail': continue
    c, w = NET.cls[i], NET.half[i] * 2
    n, st = style(t, c, w)
    if st == PLAIN: continue
    if c == 'rail': g, d = [], np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    else: g, d = gaps(i, c)
    at_ = 0.; first = 0; flat_ = level_parts(i)
    for u, k in sorted(g) + [(d[-1] + 1e9, 0)]:
        end = min(u - k, d[-1])
        lit = u < 1e8 and end > at_ and len(SIG.query(shapely.Point(np.interp(u, d, p[:, 0]), np.interp(u, d, p[:, 1])).buffer(32), predicate='intersects')) > 0
        for a, b in flat_:
            a, b = max(a, at_), min(b, end); paint(p, d, a, b, n, w / 2, st, MARK, (first if a == at_ else 0, int(lit) if b == end else 0), i)
        if c == 'express' and u < 1e8:                                  # a link's bare stretch at a junction, in the same asphalt as the rest
            for a, b in flat_: paint(p, d, max(a, end, 0), min(b, u + k, d[-1]), 0, w / 2, PLAIN, MARK, way=i)
        at_ = max(u + k, at_); first = int(lit)
print('marking quads', len(mi))

# --- planted verges beside roads and lawns between flats, left out where the ground is paved over
paved = shapely.union_all([g for g, t in zip(A.geometry, at) if t.get('landuse') in ('commercial', 'retail', 'industrial', 'construction', 'railway', 'garages', 'landfill', 'brownfield') or t.get('aeroway') in ('aerodrome', 'apron')]); shapely.prepare(paved)
verge = [g.buffer(v, quad_segs=2, cap_style='flat') for c, v in dict(express=8, major=5.5, minor=3).items() for _, _, gs in fitted[c] for g in gs]
verge = np.array(verge, dtype=object); verge = verge[~shapely.intersects(paved, verge)]
polys['turf'] = list(verge) + [g for g, t in zip(A.geometry, at) if t.get('landuse') == 'residential' or t.get('leisure') == 'golf_course']
print({k: len(v) for k, v in polys.items()})

# --- everything that leaves the ground: bridges, viaducts and the ramps up to them
decks, piers, prints, holes = D.build(NET, lambda i: gaps(i, NET.cls[i])[0] if NET.cls[i] != 'rail' else [], style, info, polys['water'] + polys['pond'])
print('deck triangles', len(decks), 'piers', len(piers), 'raised stretches', len(prints))

# --- the real lane lines, close up. Guessed ones make way for them where both are known, and show only from further off.
lq, li, lc, done, dots = markings.place(NET, prints, holes, np.concatenate([np.asarray(polys[k], dtype=object) for k in ('service', 'minor', 'major', 'express')]), dict(service=27, minor=27, major=28, express=29))
mi, mw, mm = np.array(mi, 'u4'), np.array(mw), np.array(mm); all_ = np.concatenate(mq); mi[np.isin(mw, list(done))] |= np.uint32(1 << 27)
twice = np.nonzero(mw == -2)[0]; twice = twice[np.unique(shapely.STRtree(dots).query(shapely.points(all_[twice].mean(1)), predicate='dwithin', distance=3)[0])]; mi[twice] |= np.uint32(1 << 27)
# solved centre lines of the roads and tracks, saved for everything that follows the network: see the end
net = {i: dict(cls=NET.cls[i], half=NET.half[i], tags=lt[i], nodes=nodes_[i], raised=NET.raised(i), sunk=NET.sunk(i), roof=i in NET.under, lane=NET.K.carriageway(i) if i in NET.K.sides else None, d=d, xy=xy, z=z, points=NET.long[i], planned=i in NET.K.sides and NET.K.planned(i), slip=i in BORES.beside) for i, (d, xy, z, _) in NET.ways.items()}

# --- Changi's taxiway bridges over Airport Boulevard, and the paint on taxiways and runways
air = [(int(L.osm.iloc[i]), t, shapely.get_coordinates(L.geometry.iloc[i])) for i, t in enumerate(lt) if t.get('aeroway') in ('taxiway', 'runway') and not hidden(t)]
tdecks, tpiers, tcover, tunder, (tq, ti, tm), _ = taxiways.build(T, air, net, holes)
decks += tdecks; piers += tpiers
polys['taxi'] = list(shapely.difference(np.array(polys['taxi'], dtype=object), tunder))          # the road runs open under the decks
print('taxiway bridge triangles', len(tdecks), 'piers', len(tpiers), 'taxiway and runway paint quads', len(tq))

B = gpd.read_parquet(f'{WORK}/buildings.parquet'); BT = shapely.STRtree(B.geometry.values[B.keep.values])
lot_polys, (pq, pi, pm), _ = parking.build(A, at, L, lt, B, polys, prints, holes, T)
polys['service'] += lot_polys
marks = np.concatenate([all_, lq, tq, pq]), np.r_[mi, li, ti, pi], np.r_[mm, lc, tm, pm]

# --- trees: mapped ones, mapped rows, canopy in mapped forest, and the street, park and estate planting that maps leave out.
# Species follow where each grows in Singapore. Columns: x, y, crown radius, species, height variation.
FOREST, RAIN, BROAD, PALM, MANGROVE, EMERGENT = range(6)
rng = np.random.default_rng(7)
nd_ = gpd.pd.read_parquet(f'{WORK}/nodes.parquet'); tag = [json.loads(s) for s in nd_.tags]; is_tree = np.array([t.get('natural') == 'tree' for t in tag])
tr = nd_[is_tree][['x', 'y']].values; palm = np.array([('palm' in json.dumps(t).lower()) for t, k in zip(tag, is_tree) if k])
rows = [shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(0, g.length, 9.))) for g, t in zip(L.geometry, lt) if t.get('natural') == 'tree_row']
HARD = shapely.STRtree(np.concatenate([np.array(polys[k], dtype=object) for k in ('water', 'pond', 'express', 'major', 'minor', 'service', 'pave', 'rail', 'runway', 'taxi', 'pitch', 'rubber', 'pool')] + [shapely.buffer(np.array([g for g, *_ in prints], dtype=object), np.array([w for _, w, _ in prints]) + 2), shapely.buffer(np.array(holes, dtype=object), 2)]
                                     + [np.array([g.buffer(sites.BRIDGES[t['name']].clear if t.get('name') in sites.BRIDGES else 3) for g, t in zip(L.geometry, lt) if isbridge(t) and RC.get(t.get('highway'), '')[:1] == ('path',)], dtype=object)]))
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
for c, (gap, off) in dict(express=(15., 5.5), major=(14., 3.8), minor=(19., 2.4)).items():
    for i, parts, _ in fitted[c]:
        for a, b in parts:
            if b - a < 25: continue
            u = np.arange(a + 8, b - 6, gap); u = u + rng.uniform(-2.5, 2.5, len(u)); q, n = NET.K.line(i, u); v, l, r = NET.K.sides[i]
            for e, sg in ((l, 1), (r, -1)): street.append(q + n * sg * (np.interp(u, v, e) + off)[:, None]); wide.append(np.full(len(u), c != 'minor'))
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
trees = trees[~shapely.intersects(tcover, shapely.buffer(shapely.points(trees[:, :2]), trees[:, 2], quad_segs=2))]       # nothing grows through a taxiway bridge or its banks
print('trees mapped', len(known), 'forest', len(fc), 'mangrove', len(mg), 'parks', len(pk), 'estates', len(es), 'streets', len(street))
pickle.dump(dict(polys={k: np.array(v, dtype=object) for k, v in polys.items()}, M=M, decks=decks, piers=piers, trees=trees, SG=SG, holes=np.array(holes, dtype=object), marks=marks), open(f'{WORK}/ground.pkl', 'wb'))
pickle.dump(prints, open(f'{WORK}/raised.pkl', 'wb'))          # (centre line with heights, half width, class) for walkways.py
# Solved centre lines for anything that follows the network: OSM line index -> class, half width, tags, node ids, distance along, x y, and surface height z.
# z is absolute and is the road's own surface, on the ground as well as on bridges. Ways that share a node share its z.
pickle.dump(net, open(f'{WORK}/network.pkl', 'wb'))
