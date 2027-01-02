"""Street and park furniture: where each piece stands. Writes public/city/furniture.bin, which src/decor/furniture.ts draws,
and data/work/parkways.json, the paths of parks, for streetlife.ts to send people down.

Two kinds of place. What OpenStreetMap maps stands where it is mapped: toll gantries, taxi stands, playgrounds, fitness corners, shelters, barbecue pits,
fountains, bicycle stands, food courts. What nobody maps goes by rule: railings beside crossings with lights, benches and bins along park paths, boards where a
path enters a park, tables and stalls outside food courts, pillar boxes by post offices and station exits. Nothing stands in a building, on a road or in a tree."""
import json
import os
import pickle
from collections import Counter
import geopandas as gpd
import numpy as np
import shapely
from common import *
import roadside

MAGIC = 0x314E5246; KINDS = ['rail', 'toll', 'taxi', 'post', 'table', 'stall', 'brolly', 'bench', 'chess', 'hut', 'pavilion', 'pit', 'bin', 'board', 'tower', 'swing', 'seesaw', 'dome', 'rider', 'bars', 'strider', 'incline', 'cycles', 'tap', 'bed', 'fountain', 'hoop',
    'guard', 'barrier', 'fence', 'hedge', 'shrub', 'flowers', 'ferns', 'keep', 'limit40', 'limit50', 'limit60', 'limit70', 'limit80', 'limit90', 'noentry', 'giveway', 'parking', 'beacon', 'cabinet', 'hydrant', 'bollard']      # as in src/decor/shapes.ts
SIZE = dict(rail=.15, toll=.3, taxi=1.6, post=.35, table=1.1, stall=1.5, brolly=.2, bench=.9, chess=1.1, hut=2.8, pavilion=4.2, pit=1.1, bin=.3, board=.7, tower=2.6, swing=1.9, seesaw=1.5, dome=1.7, rider=.5, bars=1.9, strider=.6, incline=.9, cycles=1.5, tap=.3, bed=1.2, fountain=3.1, hoop=.1, guard=1., barrier=1., fence=1., hedge=1., shrub=.85, flowers=.85, ferns=.7, keep=.35, noentry=.35, giveway=.35, parking=.35,
    beacon=.3, cabinet=.5, hydrant=.3, bollard=.2, **{f'limit{v}': .35 for v in roadside.LIMITS})
MAPPED, RULE = 'mapped', 'by rule'; T = Terrain(); rng = np.random.default_rng(7); ROAD = 'service', 'minor', 'major', 'express'
PATH = {'footway', 'path', 'pedestrian', 'cycleway', 'track', 'steps'}


class Site:
    """What is already there, and what has been put there so far."""
    def __init__(s):
        G = pickle.load(open(os.environ.get('GROUND', f'{WORK}/ground.pkl'), 'rb')); s.polys = G['polys']; s.road = np.concatenate([np.asarray(G['polys'][k], dtype=object) for k in ROAD]); s.RT = shapely.STRtree(s.road); s.SG = G['SG']; shapely.prepare(s.SG)
        s.wet = shapely.STRtree(np.concatenate([np.asarray(G['polys'][k], dtype=object) for k in ('water', 'pond', 'pool', 'tidal', 'rail', 'runway', 'taxi')])); s.pitch = shapely.STRtree(np.asarray(G['polys']['pitch'], dtype=object)); t = np.asarray(G['trees']); s.trees = shapely.STRtree(shapely.points(t[:, :2]))
        b = gpd.read_parquet(f'{WORK}/buildings.parquet', columns=['geometry']).geometry.values; s.build = shapely.STRtree(np.asarray(b, dtype=object)); s.deck = shapely.STRtree(np.array([g for g, *_ in pickle.load(open(f'{WORK}/raised.pkl', 'rb'))], dtype=object)); s.out = []; s.why = Counter(); s.taken = {}
        f = f'{WORK}/street.pkl'; s.posts = shapely.STRtree(shapely.points(np.array([p[:2] for p in pickle.load(open(f, 'rb')).get('posts', [(0, 0)])]))) if os.path.exists(f) else None

    def free(s, p, r, road=True, pitch=True, tree=.5):
        """Which points have room of radius r round them."""
        p = np.asarray(p, float).reshape(-1, 2); g = shapely.points(p); bad = ~shapely.contains_xy(s.SG, p[:, 0], p[:, 1])
        for t, d in ((s.build, r + .3), (s.wet, r + .2), (s.RT if road else None, r + .15), (s.pitch if pitch else None, r), (s.trees, max(tree, .1) + min(r, 1.2) * .8), (s.posts, r + .2), (s.deck, r + 9)):
            if t is not None: bad[np.unique(t.query(g, predicate='dwithin', distance=d)[0])] = True
        return ~bad

    def near(s, x, y, r):
        """Whether something has been put down within its own size and r of here."""
        i, j = int(x // 12), int(y // 12); return any(np.hypot(a - x, b - y) < r + q for m in range(i - 1, i + 2) for n in range(j - 1, j + 2) for a, b, q in s.taken.get((m, n), ()))

    def put(s, kind, x, y, yaw, how, wide=0., look=None, size=None, z=None):
        r = SIZE[kind] if size is None else size
        if s.near(x, y, r): return False
        s.taken.setdefault((int(x // 12), int(y // 12)), []).append((x, y, r)); s.out.append((x, y, float(T(np.array([x]), np.array([y]))[0]) + .03 if z is None else z, yaw, KINDS.index(kind), int(rng.integers(16)) if look is None else look, wide)); s.why[kind, how] += 1; return True


def tangent(line, u): p, q = shapely.get_coordinates(shapely.line_interpolate_point(line, np.clip([u - .6, u + .6], 0, line.length))); return np.arctan2(q[1] - p[1], q[0] - p[0])
def spread(area, step, keep):
    """Points inside an area, step apart in rows along its longest side and at least `keep` from its edge, the middle one first."""
    box = np.array(shapely.minimum_rotated_rectangle(area).exterior.coords)[:4]; e = box[1] - box[0], box[2] - box[1]; a = e[0] if np.hypot(*e[0]) > np.hypot(*e[1]) else e[1]; yaw = np.arctan2(a[1], a[0]); c = np.array(area.centroid.coords[0]); u, v = np.array([np.cos(yaw), np.sin(yaw)]), np.array([-np.sin(yaw), np.cos(yaw)])
    n = int(max(np.hypot(*e[0]), np.hypot(*e[1])) / step / 2) + 1; g = np.array([(i, j) for i in range(-n, n + 1) for j in range(-n, n + 1)], float); p = c + g[:, :1] * step * u + g[:, 1:] * step * v; inner = shapely.buffer(area, -keep); k = shapely.contains_xy(inner, p[:, 0], p[:, 1]); p = p[k]; return p[np.argsort(np.hypot(*(p - c).T))], yaw


def main():
    S = Site(); A = gpd.read_parquet(f'{WORK}/areas.parquet'); at = [json.loads(t) for t in A.tags]; ag = A.geometry.values; L = gpd.read_parquet(f'{WORK}/lines.parquet'); lt = [json.loads(t) for t in L.tags]; lg = L.geometry.values; import pandas as pd; Q = pd.read_parquet(f'{WORK}/nodes.parquet'); nt = [json.loads(t) for t in Q.tags]; nx = Q[['x', 'y']].to_numpy(float)
    N = pickle.load(open(f'{WORK}/network.pkl', 'rb')); drive = [i for i, w in N.items() if w['cls'] in ROAD and not w['roof']]; DT = shapely.STRtree(np.array([shapely.linestrings(N[i]['xy'][:, :2]) for i in drive])); spots = lambda f: [(nx[k], t) for k, t in enumerate(nt) if f(t)]
    areas = lambda f: [(ag[k], t) for k, t in enumerate(at) if f(t)]
    def beside(p, off, far=25., cls=ROAD):
        """The nearest road edge to p on the ground: a point `off` outside it on p's side, and the way that faces the road."""
        j, d = DT.query_nearest(shapely.Point(p), max_distance=far, return_distance=True); j = [(q, e) for q, e in zip(np.atleast_1d(j), np.atleast_1d(d)) if N[drive[q]]['cls'] in cls]
        if not j: return
        w = N[drive[j[0][0]]]; line = DT.geometries[j[0][0]]; u = float(line.project(shapely.Point(p))); a = tangent(line, u); q = np.array(line.interpolate(u).coords[0]); n = np.array([-np.sin(a), np.cos(a)]); side = 1 if (np.asarray(p) - q) @ n >= 0 else -1
        v, l, r = w['lane'] if w['lane'] is not None else ([0, 1], [w['half']] * 2, [w['half']] * 2); e = float(np.interp(u, v, l if side > 0 else r)); z = float(np.interp(u, w['d'], w['z']))
        if abs(z - T(q[:1], q[1:])[0]) > 1.: return                        # up on a viaduct
        return q + n * side * (e + off), a + (-np.pi / 2 if side > 0 else np.pi / 2), a

    # --- what OSM maps along the roads
    owner = {}
    for i in drive:
        for k, n in enumerate(N[i]['nodes']): owner.setdefault(n, []).append((i, k))
    for k, t in enumerate(nt):
        if t.get('highway') != 'toll_gantry': continue
        own = [q for q in owner.get(int(Q.osm.iloc[k]), ()) if N[q[0]]['cls'] != 'service']
        if not own: j, d = DT.query_nearest(shapely.Point(nx[k]), max_distance=15, return_distance=True); own = [(drive[q], None) for q in np.atleast_1d(j)]
        if not own: continue
        w = N[own[0][0]]; line = shapely.linestrings(w['xy'][:, :2]); u = float(line.project(shapely.Point(nx[k]))); a = tangent(line, u); q = np.array(line.interpolate(u).coords[0]); v, l, r = w['lane'] if w['lane'] is not None else ([0, 1], [w['half']] * 2, [w['half']] * 2); l, r = np.interp(u, v, l) + 1., np.interp(u, v, r) + 1.
        c = q + np.array([-np.sin(a), np.cos(a)]) * (l - r) / 2; S.put('toll', *c, a, MAPPED, wide=(l + r) / 2 - 1, z=float(np.interp(u, w['d'], w['z'])))
    for p, t in spots(lambda t: t.get('amenity') == 'taxi') + [(np.array(g.centroid.coords[0]), t) for g, t in areas(lambda t: t.get('amenity') == 'taxi')]:
        b = beside(p, 2.1, 40)
        if b is None: continue
        for shift in (0, 5, -5, 10, -10, 16, -16):
            c = b[0] + shift * np.array([np.cos(b[2]), np.sin(b[2])])
            if S.free(c + np.outer([-2.4, 0, 2.4], [np.cos(b[2]), np.sin(b[2])]), 1.1).all() and S.put('taxi', *c, b[1], MAPPED): break
    for p, t in spots(lambda t: t.get('amenity') in ('post_box', 'post_office')):
        for off in (1.2, 2.2, 3.4):
            b = beside(p, off, 60)
            if b is not None and S.free(b[0], .4)[0]: S.put('post', *b[0], b[1] + np.pi, MAPPED if t['amenity'] == 'post_box' else RULE, look=0); break

    # --- railings beside the crossings with lights: along the kerb on either side of each, as they stop people crossing anywhere else
    sig = [g for g, t in zip(lg, lt) if t.get('footway') == 'crossing' and t.get('crossing') == 'traffic_signals' and 5 < g.length < 60]; paths = shapely.STRtree(np.array([g for g, t in zip(lg, lt) if t.get('highway') in PATH], dtype=object)); ctree = shapely.STRtree(np.array([g for g, t in zip(lg, lt) if t.get('footway') == 'crossing'], dtype=object))
    big = shapely.STRtree(np.concatenate([np.asarray(S.polys[k], dtype=object) for k in ('major',)])); small = shapely.STRtree(np.concatenate([np.asarray(S.polys[k], dtype=object) for k in ('service',)])); got = []
    for g in sig:
        ends = np.array(g.coords)[[0, -1]]; c = np.array(g.interpolate(.5, normalized=True).coords[0]); zone = shapely.Point(c).buffer(g.length / 2 + 16); k = big.query(zone, predicate='intersects')
        if not len(k): continue
        edge = shapely.buffer(shapely.union_all(big.geometries[k]), .55, quad_segs=3).boundary.intersection(zone)
        for l in shapely.get_parts(shapely.line_merge(edge) if edge.geom_type == 'MultiLineString' else edge):
            if l.geom_type == 'LineString' and l.length > 4: got += [(l, u) for u in np.arange(1.3, l.length - 1.2, 2.5)]
    if got:
        mid = np.array([l.interpolate(u).coords[0] for l, u in got]); pt = shapely.points(mid); ok = np.ones(len(pt), bool)
        for t, d in ((ctree, 3.4), (small, 3.), (paths, 1.6), (S.build, 1.2), (S.trees, .7), (S.wet, 1.), (S.deck, 8.), (S.posts, .5)):
            if t is not None: ok[np.unique(t.query(pt, predicate='dwithin', distance=d)[0])] = False
        ok[np.unique(ctree.query(pt, predicate='dwithin', distance=17)[0])] &= True; far = np.ones(len(pt), bool); far[np.unique(ctree.query(pt, predicate='dwithin', distance=17)[0])] = False; ok &= ~far; ok[np.unique(S.RT.query(pt, predicate='dwithin', distance=.35)[0])] = False
        q, j = DT.query(pt, predicate='dwithin', distance=14); h = np.array([np.mean(N[i]['lane'][1:]) if N[i]['lane'] is not None else N[i]['half'] for i in drive]); ok[q[shapely.distance(pt[q], DT.geometries[j]) < h[j] + .1]] = False      # a lane that runs wide of its kerb
        for k in np.nonzero(ok)[0]: S.put('rail', *mid[k], tangent(*got[k]) + np.pi / 2, RULE, wide=.25, look=0, size=1.)

    # --- tables and stalls outside food courts and coffee shops
    BG = S.build.geometries
    for p, n in [(p, 6) for p, t in spots(lambda t: t.get('amenity') == 'food_court')] + [(np.array(g.centroid.coords[0]), 16) for g, t in areas(lambda t: t.get('amenity') in ('food_court', 'marketplace') or 'hawker' in t.get('name', '').lower())]:
        j, d = S.build.query_nearest(shapely.Point(p), max_distance=25, return_distance=True); j = np.atleast_1d(j)
        if not len(j): continue
        ring = shapely.get_parts(shapely.buffer(BG[j[0]], 2.3, join_style='mitre'))[0].exterior; u0 = ring.project(shapely.Point(p)); made = 0
        for m, o in enumerate(sorted(np.arange(0, min(ring.length, 60), 2.6), key=lambda v: min(v, ring.length - v))):
            if made >= n: break
            u = (u0 + (o if m % 2 else -o)) % ring.length; q = np.array(ring.interpolate(u).coords[0]); a = tangent(ring, u)
            if S.free(q, 1., tree=.9)[0] and not len(paths.query(shapely.Point(q), predicate='dwithin', distance=.9)) and S.put('table', *q, a, RULE, size=1.15): made += 1; (made % 4 == 2) and S.out.append((*q, S.out[-1][2], a, KINDS.index('brolly'), int(rng.integers(16)), 0.))
        if made > 2:
            inner = shapely.get_parts(shapely.buffer(BG[j[0]], 1.5, join_style='mitre'))[0].exterior
            for o in (made * 1.5 + 2, -made * 1.5 - 2):
                u = (inner.project(shapely.Point(p)) + o) % inner.length; q = np.array(inner.interpolate(u).coords[0]); a = tangent(inner, u); out = a + np.pi / 2 if not shapely.contains_xy(shapely.Polygon(inner), *(q + .5 * np.array([-np.sin(a), np.cos(a)]))) else a - np.pi / 2
                if S.free(q, .9)[0]: S.put('stall', *q, out, RULE)

    # --- parks. First what is mapped
    for g, t in areas(lambda t: t.get('leisure') == 'playground') + [(shapely.Point(p).buffer(6), t) for p, t in spots(lambda t: t.get('leisure') == 'playground')]:
        g = max(shapely.get_parts(shapely.make_valid(g)), key=lambda q: q.area); pts, yaw = spread(g, 1.5, 1.); big_ = g.area; want = ['tower'] + (['swing'] if big_ > 110 else []) + (['dome'] if big_ > 200 else []) + ['rider', 'seesaw'] + (['rider', 'swing', 'tower'] if big_ > 420 else []) + (['dome', 'seesaw', 'rider'] if big_ > 900 else []); ok = S.free(pts, .6, pitch=False, tree=.3) if len(pts) else []; pts = pts[ok] if len(pts) else pts
        if len(pts) == 0: continue
        inner = np.array([g.boundary.distance(shapely.Point(q)) for q in pts])
        for k in want:
            for q, d in zip(pts, inner):
                if d > SIZE[k] * (.75 if k == 'tower' else .9) and S.put(k, *q, yaw + (0 if k in ('tower', 'seesaw') else rng.choice([0, np.pi / 2]) if k != 'rider' else rng.uniform(0, 6.28)), MAPPED): break
    for g, t in areas(lambda t: t.get('leisure') == 'fitness_station' or 'fitness' in t.get('sport', '') and 'building' not in t and t.get('leisure') not in ('fitness_centre', 'sports_centre')) + [(shapely.Point(p).buffer(4), t) for p, t in spots(lambda t: t.get('leisure') == 'fitness_station')]:
        g = max(shapely.get_parts(shapely.make_valid(g)), key=lambda q: q.area); pts, yaw = spread(g, 1.2, .6); pts = pts[S.free(pts, .5, pitch=False, tree=.3)] if len(pts) else pts
        if g.area > 1500: pts = pts[:150]
        for k in ('bars', 'strider', 'incline', 'strider') + (('strider', 'incline', 'bars') if g.area > 90 else ()):
            for q in pts:
                if S.put(k, *q, yaw + rng.choice([0, np.pi]), MAPPED): break
    for g, t in areas(lambda t: t.get('amenity') == 'shelter' and t.get('building', 'no') in ('no', 'roof', 'yes') and t.get('shelter_type') not in ('public_transport', 'wildlife_hide')) + [(shapely.Point(p).buffer(2.5), t) for p, t in spots(lambda t: t.get('amenity') == 'shelter' and t.get('shelter_type') != 'public_transport')]:
        g = max(shapely.get_parts(shapely.make_valid(g)), key=lambda q: q.area); c = np.array(g.centroid.coords[0])
        if len(S.build.query(shapely.Point(c), predicate='dwithin', distance=1.)): continue                    # built already, by its own outline
        _, yaw = spread(g, 9, 0); k = 'pavilion' if g.area > 34 or t.get('shelter_type') == 'pavilion' and g.area > 24 else 'hut'
        if S.free(c, 1.5, pitch=False, tree=.2)[0]: S.put(k, *c, yaw, MAPPED)
    for p, t in spots(lambda t: 'bbq' in t.get('amenity', '')) + [(np.array(g.centroid.coords[0]), t) for g, t in areas(lambda t: t.get('amenity') == 'bbq')]:
        if S.free(p, .9)[0]: S.put('pit', *p, rng.uniform(0, 6.28), MAPPED)
    for p, t in spots(lambda t: t.get('amenity') == 'fountain') + [(np.array(g.centroid.coords[0]), t) for g, t in areas(lambda t: t.get('amenity') == 'fountain' and True) if g.area < 400]:
        if S.free(p, .1, pitch=False)[0] or len(S.wet.query(shapely.Point(p), predicate='intersects')): S.put('fountain', *p, 0, MAPPED)
    for p, t in spots(lambda t: t.get('amenity') == 'bicycle_parking') + [(np.array(g.centroid.coords[0]), t) for g, t in areas(lambda t: t.get('amenity') == 'bicycle_parking')]:
        if S.free(p, 1.)[0]: S.put('cycles', *p, rng.uniform(0, 6.28), MAPPED)
    for k, t in (('drinking_water', 'tap'), ('bench', 'bench'), ('waste_basket', 'bin')):
        for p, _ in spots(lambda q: q.get('amenity') == k):
            if S.free(p, .3)[0]: S.put(t, *p, rng.uniform(0, 6.28), MAPPED)

    # --- then by rule, along the paths of every park and park connector
    parks = [(g, t) for g, t in areas(lambda t: t.get('leisure') in ('park', 'garden', 'dog_park')) if g.area > 400]; PT = shapely.STRtree(np.array([g for g, _ in parks], dtype=object)); inside = lambda p: len(PT.query(shapely.Point(p), predicate='intersects')) > 0
    walks, planted = [], []
    for g, t, ids in zip(lg, lt, map(json.loads, L.nodes)):
        if t.get('highway') not in PATH - {'steps', 'track'} or t.get('tunnel') or t.get('bridge') or t.get('layer', '0') not in ('0',) or t.get('footway') in ('crossing', 'sidewalk') or t.get('indoor') or g.length < 12: continue
        link = 'connector' in t.get('name', '').lower() or t.get('leisure') == 'park_connector'; half = (1.6 if t.get('highway') == 'cycleway' or link else 1.1); k = PT.query(g, predicate='intersects')
        if not link and not len(k): continue
        planted.append((g, half))
        if len(ids) == len(g.coords) and (link or sum(shapely.length(shapely.intersection(g, parks[j][0])) for j in k) > .6 * g.length) and not t.get('access', 'yes').startswith(('no', 'private')): big = max((parks[j][0].area for j in k), default=0); walks.append(dict(ids=[int(v) for v in ids], xy=np.round(shapely.get_coordinates(g), 2).tolist(), busy=int(np.clip(12 + 5 * np.log10(max(big, 1e3) / 1e3) * 4, 12, 62)) if not link else 20))
        for u in np.arange(rng.uniform(8, 34), g.length - 3, 46. if not link else 110.):
            q = np.array(g.interpolate(u).coords[0])
            if not link and not inside(q): continue
            a = tangent(g, u); n = np.array([-np.sin(a), np.cos(a)]); sd = rng.choice([1, -1])
            for sd in (sd, -sd):
                c = q + n * sd * (half + .75)
                if not S.free(c, .7, tree=.4)[0] or len(paths.query(shapely.Point(c), predicate='dwithin', distance=half + .3)): continue
                if S.put('bench', *c, a + (-np.pi / 2 if sd > 0 else np.pi / 2), RULE) and rng.random() < .4:
                    e = c + np.array([np.cos(a), np.sin(a)]) * 1.6
                    if S.free(e, .3)[0]: S.put('bin', *e, a + (-np.pi / 2 if sd > 0 else np.pi / 2), RULE)
                break
        for j in k:                                                        # a board where the path comes in
            if parks[j][0].area < 4000: continue
            x = shapely.intersection(shapely.boundary(parks[j][0]), g)
            for q in shapely.get_coordinates(x)[:2]:
                u = float(g.project(shapely.Point(q))); a = tangent(g, u); inward = 1 if shapely.contains_xy(parks[j][0], *np.array(g.interpolate(min(u + 3, g.length)).coords[0])) else -1; c = q + inward * 3 * np.array([np.cos(a), np.sin(a)]) + (half + .7) * np.array([-np.sin(a), np.cos(a)])
                if S.near(*c, 25) and any(KINDS[o[4]] == 'board' and np.hypot(o[0] - c[0], o[1] - c[1]) < 60 for o in S.out[-400:]): continue
                if S.free(c, .5)[0]: S.put('board', *c, a + (np.pi if inward > 0 else 0), RULE, look=int(rng.integers(4)))
    for g, t in parks:
        if t.get('leisure') == 'garden' and g.area < 30000 or t.get('leisure') == 'park' and g.area > 6000:
            pts, yaw = spread(g, 19., 2.5); pts = pts[rng.permutation(len(pts))[:40]] if len(pts) else pts
            n = 0; want = min(8, max(1, int(g.area / (900 if t['leisure'] == 'garden' else 9000))))
            for q, f in zip(pts, S.free(pts, 1.2) if len(pts) else ()):
                if n >= want: break
                if f and not len(paths.query(shapely.Point(q), predicate='dwithin', distance=2.6)): n += S.put('bed' if t['leisure'] == 'garden' or n % 2 else 'chess', *q, yaw, RULE)
    for g, t in zip(lg, lt):                                               # boardwalks have a rail on both sides
        if t.get('highway') not in PATH or not (t.get('bridge') == 'boardwalk' or t.get('surface') == 'wood' and t.get('bridge') != 'yes' and t.get('highway') != 'steps') or t.get('layer', '0') not in ('0', '1') or g.length < 6: continue
        for u in np.arange(1.25, g.length - 1, 2.5):
            a = tangent(g, u); q = np.array(g.interpolate(u).coords[0])
            for sd in (1, -1):
                c = q + sd * 1.2 * np.array([-np.sin(a), np.cos(a)])
                if t.get('bridge') != 'boardwalk' and not len(paths.query(shapely.Point(c), predicate='dwithin', distance=.95)): S.put('hoop', *c, a + np.pi / 2, MAPPED, wide=.25, look=0, size=.5)

    lit = shapely.STRtree(sig); zebras = [g for g, t in zip(lg, lt) if t.get('footway') == 'crossing' and 'zebra' in (t.get('crossing', ''), t.get('crossing:markings', ''), t.get('crossing_ref', '')) and 4 < g.length < 60 and not len(lit.query(g, predicate='dwithin', distance=16))]
    roadside.place(S, N, drive, T, rng, ctree, paths, areas, spots, parks, planted, zebras, lambda kind, x, y, yaw, how=RULE, **k: S.put(kind, x, y, yaw, how, **k))

    json.dump(walks, open(f'{WORK}/parkways.json', 'w'), separators=(',', ':')); print('park paths for walkers', len(walks), 'km', round(sum(np.hypot(*np.diff(np.array(w['xy']), axis=0).T).sum() for w in walks) / 1000))
    a = np.array(S.out, float); a = a[np.lexsort((a[:, 0] // 250, a[:, 1] // 250))]; v = lambda t: np.round(t).astype(int); from traffic import cols, write
    crc = write('furniture.bin', [MAGIC, len(a)], cols(v(a[:, 0] * 8), v(a[:, 1] * 8), v((a[:, 2] + 60) * 50), v(a[:, 3] / (2 * np.pi) * 256) & 255, a[:, 4].astype(int), a[:, 5].astype(int), v(a[:, 6] * 8))); f = f'{OUT}/manifest.json'; m = json.load(open(f)); m['furniture'] = crc; json.dump(m, open(f + '.next', 'w'), separators=(',', ':')); os.replace(f + '.next', f)
    for k in KINDS: print(f'{k:9}', *[f'{h} {S.why[k, h]}' for h in (MAPPED, RULE) if S.why[k, h]])
    print('pieces', len(a))


if __name__ == '__main__': main()
