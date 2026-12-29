"""Ships, boats and fish farms. Writes ships.bin, and its checksum into the manifest. Needs the OpenStreetMap extract, the coastline, the terrain and
the work of ground.py. It can run by itself at any time after index.py, which writes the manifest afresh.

Anchorages, ferry lines, piers, marinas, naval bases, police bases and fish farms are where OpenStreetMap maps them. Which vessels lie there, and how
many, is made up to look typical: nothing here follows a real ship."""
import json
import math
import random
import sys
from collections import Counter
import geopandas as gpd
import numpy as np
import osmium
import pickle
import shapely
import shapely.ops
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from shapely.geometry import LineString, Point, Polygon, box
from traffic import cols, write
from common import *

MAGIC = 0x50494853
# name: length and beam in metres. The same order and sizes as KINDS in src/sea/ships.ts, which a unit test checks.
KINDS = dict(ultra=(400, 61), feeder=(172, 28), bulker=(225, 32), crude=(330, 58), product=(183, 32), bunker=(85, 15), moss=(290, 49), membrane=(290, 46), lpg=(120, 20), cars=(200, 35), cargo=(120, 19),
             cruise=(330, 41), frigate=(115, 16), littoral=(80, 12), landing=(141, 21), patrol=(23, 6.2), interceptor=(12, 3.4), ferry=(40, 9), island=(24, 7), bumboat=(12, 3.6), dinghy=(4.2, 1.4), yacht=(12, 3.8), motor=(18, 5), tug=(30, 11))
ID = {k: i for i, k in enumerate(KINDS)}
KN = .5144
TIDE = math.radians(252)                                          # ships at anchor all swing to the same tide
R = random.Random(65)
at = lambda lon, lat: to_svy.transform(lon, lat)
unit = lambda v: np.asarray(v, float) / max(np.hypot(*v), 1e-9)


def read():
    """What OpenStreetMap maps at sea, as (id, tags, shape)."""
    out = []
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf').with_locations():
        if o.is_relation(): continue
        t = o.tags
        if not (t.get('route') == 'ferry' or 'seamark:type' in t or t.get('leisure') == 'marina' or t.get('man_made') in ('pier', 'quay', 'breakwater') or t.get('landuse') == 'aquaculture'): continue
        if o.is_node(): g = Point(at(o.lon, o.lat))
        else:
            p = [at(n.lon, n.lat) for n in o.nodes if n.location.valid()]
            if len(p) < 2: continue
            g = LineString(p)
        out.append((o.id, dict(t), g))
    return out


SEA = read()
of = lambda k, v: [(i, t, g) for i, t, g in SEA if t.get(k) == v]
coast = shapely.make_valid(shapely.union_all(gpd.read_file(f'{WORK}/coast.gpkg').geometry.values))
PIERS = [g for k in ('pier', 'quay', 'breakwater') for _, _, g in of('man_made', k) if g.geom_type == 'LineString']
solid = [Polygon(g).buffer(0) if g.is_ring and len(g.coords) > 3 else g.buffer(1.5, cap_style='flat') for g in PIERS]
LAND = shapely.union_all([coast, *solid]); shapely.prepare(LAND); EDGE = LAND.boundary
DRAWN = pickle.load(open(f'{WORK}/ground.pkl', 'rb'))['polys']; T = Terrain(); PATCH = shapely.STRtree(np.concatenate([DRAWN[k] for k in ('water', 'tidal', 'pond', 'park', 'sand')]))
FARMS = [(i, t, g) for i, t, g in SEA if (t.get('seamark:type') in ('marine_farm', 'hulk') or t.get('landuse') == 'aquaculture') and not coast.contains(g.centroid)]
FIELD = shapely.union_all([(Polygon(g) if g.geom_type == 'LineString' and len(g.coords) > 3 else g).buffer(12) for _, _, g in FARMS])

still, taken, dropped = [], [], []                                # (x, y, heading, kind, look, size) and their outlines


def lift(p):
    """How high the water is drawn at some points: basins and docks mapped as water lie on the terrain, a little above the open sea."""
    p = np.asarray(p, float); z = np.zeros(len(p)); k = np.unique(PATCH.query(shapely.points(p), predicate='intersects')[0]); z[k] = np.clip(T(p[k, 0], p[k, 1]), 0, 9); return z


def hull(x, y, a, kind, size=1., pad=0.):
    l, b = KINDS[kind]; l, b = l * size / 2 + pad, b * size / 2 + pad; c, s = math.cos(a), math.sin(a)
    return Polygon([(x + u * c - v * s, y + u * s + v * c) for u, v in ((l, b), (-l, b), (-l, -b), (l, -b))])


def clear(h): return not LAND.intersects(h) and not FIELD.intersects(h) and not any(h.intersects(q) for q in taken if q.distance(h) < 1)


def put(x, y, a, kind, size=1., look=None):
    still.append((x, y, a % (2 * math.pi), ID[kind], R.randrange(256) if look is None else look, size)); taken.append(hull(x, y, a, kind, size)); shapely.prepare(taken[-1])


EDGES = shapely.get_parts(shapely.simplify(shapely.get_parts(EDGE), 2.5)); EDGES = np.concatenate([shapely.linestrings(np.stack([c[:-1], c[1:]], 1)) for c in map(shapely.get_coordinates, EDGES) if len(c) > 1]); EDGES = EDGES[shapely.length(EDGES) > 4]; NEAR = shapely.STRtree(EDGES)


def berth(x, y, kind, size=1., turn=None, reach=60.):
    """Lie alongside a quay or pier near a point on the water, as close in as the ship fits. The nearest sides are tried first, longer ones before shorter."""
    p = Point(x, y); k = NEAR.query(p, predicate='dwithin', distance=reach + 120); d = shapely.distance(EDGES[k], p); l, b = KINDS[kind][0] * size, KINDS[kind][1] * size; a = R.random() < .5 if turn is None else turn
    for i in k[np.argsort(d - np.minimum(shapely.length(EDGES[k]), l) * .15)][:14]:
        c = shapely.get_coordinates(EDGES[i]); u = unit(c[1] - c[0]); m = shapely.line_locate_point(EDGES[i], p); q = c[0] + u * m
        for n in (np.array([-u[1], u[0]]), np.array([u[1], -u[0]])):
            if LAND.contains(Point(q + n * 4)): continue
            for off in np.arange(0, 26, 1.5):
                for slide in (0, .2, -.2, .45, -.45, .8, -.8, 1.2, -1.2):
                    w = q + u * slide * l + n * (b / 2 + 1.5 + off); g = math.atan2(u[1], u[0]) + math.pi * a
                    if abs(m + slide * l - np.clip(m + slide * l, 0, EDGES[i].length)) < l * .3 and clear(hull(*w, g, kind, size, .4)): put(*w, g, kind, size); return True
    dropped.append((kind, round(x), round(y))); return False


def row(a, b, kinds, gap=28.):
    """Ships one behind another along a straight quay from a to b, both given on the water."""
    a, b = np.array(a, float), np.array(b, float); u = unit(b - a); room = np.hypot(*(b - a)) - sum(KINDS[k][0] * s for k, s in kinds); s = max(room / (len(kinds) + 1), gap)
    p = a.copy()
    for k, z in kinds: l = KINDS[k][0] * z; p = p + u * (s + l / 2); berth(*p, k, z); p = p + u * l / 2


# --- in port
ultra = lambda s=1.: ('ultra', s)
row((4000, 27000), (6850, 27000), [ultra(), ('feeder', 1.1), ultra(.92), ultra(), ('feeder', .95)]); row((6950, 26340), (4000, 26340), [ultra(.95), ultra(), ('feeder', 1.1), ultra(.8)])     # Tuas Port
row((4000, 25280), (6100, 25280), [ultra(.9), ('feeder', 1), ultra()]); row((4000, 24590), (7500, 24590), [ultra(), ultra(.85)])
row((18900, 29080), (20900, 27880), [ultra(.92), ('feeder', 1.05), ultra(), ultra(.75)]); row((19550, 29790), (20800, 29070), [('feeder', 1), ('feeder', 1.15), ultra(.7)]); row((20050, 30200), (21100, 29580), [('cars', 1), ('cars', .95)])   # Pasir Panjang
row((21080, 27930), (21660, 28900), [ultra(.8)]); row((22700, 28280), (21950, 27050), [ultra(), ('feeder', 1.1), ultra(.85)])
row((27000, 27270), (27700, 27690), [('feeder', 1.2), ('feeder', .9)]); row((28700, 27650), (29350, 27120), [ultra(.7)]); row((27050, 27090), (27600, 27380), [('feeder', 1.1)]); row((28350, 27380), (28950, 26800), [('feeder', 1), ('feeder', 1.25)])         # Keppel and Brani
berth(26330, 27290, 'cruise', .72, turn=1)                                                  # HarbourFront
for p in [(30960, 27500, 1.), (31130, 27640, .88)]: berth(p[0], p[1], 'cruise', p[2])                             # Marina Bay Cruise Centre
# shipyards: Tuas, Gul, Benoi, Pioneer and Sembawang
for x, y, k, s in [(7450, 33000, 'moss', .8), (7150, 32750, 'product', 1), (7650, 32950, 'cargo', 1), (7350, 32600, 'bulker', .9), (8050, 32450, 'product', 1), (7750, 32100, 'cargo', 1), (8300, 32250, 'lpg', 1), (7850, 31900, 'tug', 1), (7050, 32250, 'bunker', 1), (7250, 32100, 'product', .8),
                   (6500, 32850, 'tug', 1), (6300, 32950, 'bunker', .8), (8280, 30980, 'cargo', .9), (7900, 31500, 'bunker', 1), (9750, 31750, 'membrane', .75), (10250, 31300, 'product', .9), (9850, 31250, 'cargo', 1), (10650, 31000, 'bulker', .8), (11000, 31700, 'cargo', .9), (11130, 31500, 'bunker', 1), (10990, 32050, 'tug', 1),
                   (12500, 31700, 'bunker', 1), (13700, 31550, 'bulker', .9), (16150, 32200, 'cargo', .9), (15950, 32050, 'bunker', 1), (18850, 31250, 'cargo', .9), (19150, 31900, 'tug', 1),
                   (26950, 49650, 'product', 1), (27600, 50300, 'cruise', .8), (27450, 50180, 'membrane', .9), (28250, 49900, 'landing', 1), (28200, 49330, 'frigate', 1.2), (26750, 49400, 'cargo', 1), (27800, 50130, 'bulker', .8)]: berth(x, y, k, s)
# oil, gas and chemical jetties of Jurong Island, Bukom and Tuas
for x, y, k, s in [(6950, 28950, 'product', 1), (8080, 27000, 'product', 1), (8210, 26700, 'lpg', 1), (8350, 26450, 'bunker', 1), (11950, 25950, 'crude', .85), (12000, 25600, 'product', 1), (12150, 24850, 'product', 1.1), (11900, 24200, 'crude', 1), (11250, 23550, 'moss', 1), (10900, 23200, 'membrane', 1), (9900, 23300, 'bunker', 1),
                   (13350, 26000, 'lpg', 1), (14350, 26350, 'product', .9), (13300, 28850, 'product', 1), (12450, 29000, 'bunker', 1), (16250, 29800, 'lpg', 1), (16950, 29300, 'product', 1), (17300, 28900, 'product', .9), (17050, 27800, 'lpg', 1), (15850, 30450, 'product', .8), (14900, 30750, 'bunker', 1), (14650, 31080, 'bunker', 1), (17300, 30700, 'product', 1), (16400, 31000, 'lpg', .9),
                   (11600, 31000, 'product', .9), (18450, 24750, 'crude', 1), (18600, 24500, 'product', .8), (3020, 28800, 'product', 1), (47550, 46900, 'crude', .85)]: berth(x, y, k, s)
# offshore supply base at Loyang, tugs at Marina South and Penjuru
for x, y in [(42850, 40850), (43000, 40650), (42780, 40600), (31450, 27950), (31700, 27500), (16250, 32350)]: berth(x, y, 'tug', 1.1)
# the navy, at Changi and Tuas; the police coast guard, at its four bases and on Ubin
for x, y, k in [(49220, 33450, 'frigate'), (49360, 33450, 'frigate'), (49440, 33450, 'frigate'), (49540, 33450, 'littoral'), (49640, 33400, 'littoral'), (49130, 33450, 'frigate'), (49130, 32950, 'landing'), (49700, 33180, 'frigate'), (49950, 33040, 'landing'), (49130, 32780, 'landing'), (49300, 32650, 'littoral'), (50080, 32850, 'frigate'), (50080, 32700, 'littoral'),
                (8440, 30700, 'littoral'), (8530, 30650, 'littoral'), (8680, 30550, 'littoral'), (8760, 30520, 'littoral'), (8860, 30480, 'littoral'), (8950, 30420, 'landing')]: berth(x, y, k)
for x, y, n in [(27820, 26530, 4), (28150, 26400, 4), (28550, 26480, 4), (*at(103.6712, 1.3062), 4), (*at(103.7066, 1.4462), 4), (*at(103.9708, 1.3868), 5), (*at(103.9717, 1.4021), 2)]:
    for i in range(n): berth(x + R.uniform(-90, 90) , y + R.uniform(-40, 40), 'patrol' if i % 3 else 'interceptor', reach=160)
# bumboats and ferries waiting for passengers
for x, y, k, n in [(*at(103.9868, 1.3914), 'bumboat', 7), (*at(103.9705, 1.4015), 'bumboat', 5), (*at(103.9995, 1.3882), 'ferry', 2), (*at(103.8640, 1.2715), 'island', 4), (*at(103.8640, 1.2705), 'bumboat', 3), (*at(103.8200, 1.2624), 'ferry', 3), (*at(103.9880, 1.3130), 'ferry', 3), (*at(103.7610, 1.2920), 'island', 2), (*at(103.7955, 1.2692), 'island', 2)]:
    for i in range(n): berth(x + R.uniform(-45, 45), y + R.uniform(-45, 45), k, reach=100)
port = len(still)

# --- marinas: a boat's stern to each side of every pontoon
for name, (x, y), reach in [('Raffles Marina', at(103.6353, 1.3425), 350), ('Republic of Singapore Yacht Club', at(103.7626, 1.2934), 300), ('Keppel Bay', at(103.8127, 1.265), 400), ('ONE15 Sentosa Cove', at(103.8398, 1.2452), 450), ('SAF Yacht Club', at(103.8196, 1.4698), 250),
                           ('Marina Country Club', at(103.8983, 1.4156), 300), ('Changi Sailing Club', at(103.9796, 1.3930), 250)]:
    n = len(still)
    for g in PIERS:
        if g.distance(Point(x, y)) > reach: continue
        for a, b in zip(g.coords[:-1], g.coords[1:]):
            a, b = np.array(a), np.array(b); l = np.hypot(*(b - a))
            if l < 16: continue
            u = (b - a) / l; v = np.array([-u[1], u[0]])
            for s in np.arange(5, l - 3, 6.6):
                for side in (1, -1):
                    if R.random() < .3: continue
                    k = 'yacht' if R.random() < .5 else 'motor'; z = R.uniform(.75, 1.1); w = a + u * s + v * side * (KINDS[k][0] * z / 2 + 2.4)
                    if clear(hull(*w, math.atan2(*(v * side)[::-1]), k, z, .3)): put(*w, math.atan2(*(v * side)[::-1]), k, z)
    print(' ', name, len(still) - n, 'boats')
marina = len(still) - port

# --- ways across the water: the cheapest path on a grid that keeps off the shore
G = 40; gw, gh = NX * TILE // G, NY * TILE // G
cx, cy = np.meshgrid(X0 + (np.arange(gw) + .5) * G, Y0 + (np.arange(gh) + .5) * G); wet = ~(shapely.contains_xy(LAND, cx, cy) | shapely.contains_xy(FIELD, cx, cy)); k = np.unique(shapely.STRtree(np.concatenate([DRAWN['park'], DRAWN['sand']])).query(shapely.points(cx.ravel(), cy.ravel()), predicate='intersects')[0]); wet.ravel()[k] = False   # shoals and shore parks
for g in [*PIERS, *[q for q in taken if q.area > 900]]:
    p = shapely.get_coordinates(shapely.segmentize(g if g.geom_type == 'LineString' else g.exterior, 15)); i, j = ((p - [X0, Y0]) / G).astype(int).T; ok = (i >= 0) & (j >= 0) & (i < gw) & (j < gh); wet[j[ok], i[ok]] = False
deep = nd.distance_transform_edt(np.pad(wet, 1, constant_values=True))[1:-1, 1:-1] * G


BEND = 65.                                                         # metres
def sail(points, room=80., ring=False):
    """A smooth course through some points, staying `room` metres off if it can."""
    if ring:                                                        # turn only where there is room to
        ok = deep >= BEND + 45; points = [tuple(np.array([cx[ok], cy[ok]])[:, np.argmin((cx[ok] - x) ** 2 + (cy[ok] - y) ** 2)]) for x, y in points]
    cost = np.where(wet, 1 + 6 * np.clip(1 - deep / (room * 2.5), 0, 1) ** 2 + 60 * (deep < room), 1e4); idx = np.arange(gw * gh).reshape(gh, gw); r, c, w = [], [], []
    xs, ys = np.array(points).T; m = 5000; i0, i1 = np.clip([(xs.min() - m - X0) / G, (xs.max() + m - X0) / G], 0, gw).astype(int); j0, j1 = np.clip([(ys.min() - m - Y0) / G, (ys.max() + m - Y0) / G], 0, gh).astype(int)
    cost, idx = cost[j0:j1, i0:i1], np.arange((j1 - j0) * (i1 - i0)).reshape(j1 - j0, i1 - i0)
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):
        A = (slice(0, cost.shape[0] - dj), slice(max(0, -di), cost.shape[1] - max(0, di))); B = (slice(dj, None), slice(max(0, di), cost.shape[1] - max(0, -di))); r.append(idx[A].ravel()); c.append(idx[B].ravel()); w.append(((cost[A] + cost[B]) / 2 * math.hypot(di, dj)).ravel())
    M = coo_matrix((np.concatenate(w), (np.concatenate(r), np.concatenate(c))), shape=(idx.size, idx.size)).tocsr(); W = i1 - i0
    node = lambda p: int(np.clip((p[1] - Y0) / G - j0, 0, j1 - j0 - 1)) * W + int(np.clip((p[0] - X0) / G - i0, 0, W - 1)); out = []; pts = [*points, points[0]] if ring else list(points)
    for a, b in zip(pts[:-1], pts[1:]):
        _, prev = dijkstra(M, directed=False, indices=node(a), return_predecessors=True); k, path = node(b), []
        while k >= 0 and k != node(a): path.append(k); k = prev[k]
        q = [((k % W + i0 + .5) * G + X0, (k // W + j0 + .5) * G + Y0) for k in path[::-1]]; q = [tuple(a), *q[:-1], tuple(b)]; out += q[1:] if out else q
    if ring:                                                        # out along one side of the way and back along the other, turning no tighter than a ship can
        g = LineString(out).buffer(BEND * 1.8).buffer(-BEND * .9); return np.array(Polygon(max(shapely.get_parts(g), key=lambda q: q.area).exterior).buffer(0).exterior.simplify(1).coords)[::-1]
    return smooth(np.array(LineString(out).simplify(G * .8).coords))


def smooth(p, ring=False, n=3):
    p = np.asarray(p, float)
    for _ in range(n):                                             # cut corners; the ends of an open course stay
        a, b = p[:-1], p[1:]; q = np.stack([a * .75 + b * .25, a * .25 + b * .75], 1).reshape(-1, 2); p = np.r_[q, q[:1]] if ring else np.r_[p[:1], q[1:-1], p[-1:]]
    return np.array(LineString(p).simplify(.8).coords)


SHUTTLE, LOOP, PASS = 0, 1, 2                                      # there and back; round and round; through, and in again at the start
routes, movers = [], []


def go(p, how, kind, n=1, knots=8., wait=60., size=1., off=0.):
    """Put n vessels, evenly spread, on a course. `off` is how far right of it they keep, so that those coming the other way pass clear."""
    p = np.asarray(p, float); lo, hi = np.array([X0, Y0]) + 5, np.array([X0 + NX * TILE, Y0 + NY * TILE]) - 5
    routes.append((p, how)); s = R.random()
    for i in range(n): movers.append((len(routes) - 1, ID[kind], R.randrange(256), knots * KN * R.uniform(.94, 1.04) if how == SHUTTLE else knots * KN, (s + i / n) % 1, wait, size * R.uniform(.96, 1.04), off))


TIP = np.array([31861, 27261])                                    # the breakwater at Marina South Pier, which the mapped ferry lines cut across
def off_shore(p, room):
    """Ease the middle of a course away from anything it passes too close to; its ends lie at a jetty."""
    p = shapely.get_coordinates(shapely.segmentize(LineString(p), 20)); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; mid = (s > 110) & (s < s[-1] - 110); p = p + np.exp(-(np.hypot(*(p - TIP).T) / 110) ** 2)[:, None] * [27, -37]
    for _ in range(6):
        q = shapely.points(p); d = shapely.distance(q, LAND)
        for i in np.nonzero(mid & (d < room))[0]:
            e = np.array(shapely.ops.nearest_points(q[i], EDGE)[1].coords[0]); v = unit(p[i] - e) * (-1 if LAND.contains(q[i]) else 1); w = np.exp(-((s - s[i]) / 60) ** 2)[:, None] * mid[:, None]; p = p + w * v * (room - d[i]) * .35
    return np.array(LineString(p).simplify(.8).coords)


def inside(g):
    """The stretch of a line on the map, and whether each end is a real one."""
    q = g.intersection(box(X0 + 200, Y0 + 200, X0 + NX * TILE - 200, Y0 + NY * TILE - 200)); q = max(shapely.get_parts(q), key=lambda v: v.length) if not q.is_empty else None
    return q


FERRY = {i: (t.get('name', ''), g) for i, t, g in of('route', 'ferry') if g.geom_type == 'LineString'}
#        way         kind      n  knots wait size
LINES = {117595324: ('bumboat', 7, 8, 150, 1), 174984941: ('ferry', 2, 18, 300, .8), 78189725: ('bumboat', 2, 9, 240, 1.15), 168276439: ('island', 1, 8, 200, .7),                                        # Ubin, Tekong, Pengerang, Outward Bound
         558921059: ('island', 2, 12, 300, 1), 160832374: ('island', 1, 10, 200, 1), 558921058: ('island', 1, 12, 300, 1), 1137568618: ('island', 1, 11, 240, .9), 1137570742: ('island', 1, 11, 300, .9), 1137569215: ('island', 1, 12, 300, .9),   # Southern Islands
         425943037: ('island', 2, 12, 200, 1), 1143823846: ('island', 1, 12, 300, 1), 1016446562: ('bumboat', 2, 10, 300, 1.2),                                                                            # Bukom, Semakau, Hantu
         42920032: ('ferry', 2, 24, 300, 1), 49234861: ('ferry', 2, 24, 300, 1), 92832512: ('ferry', 3, 24, 300, 1), 254487911: ('ferry', 1, 24, 300, 1), 41573540: ('ferry', 2, 26, 300, 1.05), 1136683638: ('ferry', 2, 24, 300, 1), 41228913: ('ferry', 1, 26, 300, 1.05),
         92832256: ('ferry', 1, 24, 300, 1), 1040874813: ('ferry', 1, 26, 300, 1), 758509058: ('ferry', 1, 22, 300, 1), 758556163: ('ferry', 1, 22, 300, 1), 758562543: ('ferry', 1, 22, 300, 1)}
missing = [i for i in LINES if i not in FERRY]; print('ferry lines not found', missing)
for i, (k, n, kn, wait, z) in LINES.items():
    if i in missing: continue
    q = inside(FERRY[i][1])
    if q is None: continue
    go(off_shore(smooth(np.array(q.simplify(2).coords), n=2), 6 + KINDS[k][1] * 3), SHUTTLE, k, n, kn, wait, z, KINDS[k][1] * 1.6)

# bumboat tours of the Southern Islands; police patrols, close to the boundary with Malaysia and off the south coast; tugs and bunker boats about the anchorages
go(sail([(31600, 27700), (30900, 23800), (30250, 21500), (28300, 21600), (28000, 22700), (29300, 24300)], 130, True), LOOP, 'bumboat', 4, 9, size=1.25)
go(sail([(28950, 25000), (29700, 24500), (31200, 23700), (30300, 22000), (28900, 23600)], 120, True), LOOP, 'bumboat', 2, 8, size=1.2)
for p, n, k, kn in [([(43300, 41700), (46400, 43500), (45900, 45100), (41800, 45000), (37700, 45300), (41800, 45150), (46300, 45100), (47300, 42500)], 3, 'patrol', 14), ([(43000, 41300), (40300, 42200), (38700, 43600), (40600, 42200)], 2, 'interceptor', 16),
                    ([(13300, 47900), (9950, 45600), (7750, 41500), (9900, 45400)], 2, 'patrol', 14), ([(14500, 48500), (18800, 47900), (15500, 48800)], 1, 'interceptor', 16), ([(24500, 50500), (28500, 50250), (31500, 48300), (34200, 45600), (30600, 49300)], 2, 'patrol', 14),
                    ([(28900, 26300), (30800, 24900), (37000, 27200), (45000, 31500), (36000, 28400)], 2, 'patrol', 15), ([(8000, 30300), (7600, 24000), (9500, 21800), (14500, 23600), (9000, 22600), (7700, 26500)], 2, 'patrol', 14), ([(48000, 40500), (52500, 36000), (51000, 36500)], 1, 'patrol', 15)]:
    go(sail(p, 130, True), LOOP, k, n, kn)
for p, n, k, kn in [([(33000, 26000), (39000, 29500), (43500, 30600), (47000, 30700), (41000, 28500)], 3, 'tug', 9), ([(33500, 26500), (38000, 28700), (44000, 29300), (37000, 27000)], 3, 'bunker', 8), ([(24000, 25500), (26000, 22500), (22000, 23800), (18200, 27500)], 3, 'tug', 9),
                    ([(19000, 28300), (23500, 24600), (25800, 22900), (17000, 25200)], 2, 'bunker', 8), ([(7700, 29500), (8000, 25000), (13500, 24300), (9500, 21800)], 2, 'tug', 9), ([(47500, 42000), (51500, 36300), (53500, 32500), (50500, 36500)], 1, 'tug', 8)]:
    go(sail(p, 150, True), LOOP, k, n, kn)
# through the Strait on the mapped lanes, westbound to the north
WEST = smooth([(59800, 28900), (52600, 27900), (44500, 25700), (35000, 22100), (29500, 20600), (26200, 19000), (17500, 14200)]); EAST = smooth([(22500, 14200), (27500, 16600), (32500, 18700), (36500, 20600), (43500, 22900), (52600, 25000), (59800, 25900)])
for p in (WEST, EAST):
    for i, (k, z) in enumerate([('ultra', 1), ('crude', 1), ('bulker', 1), ('membrane', 1), ('product', 1), ('feeder', 1), ('cars', 1)]): routes.append((p, PASS)); movers.append((len(routes) - 1, ID[k], R.randrange(256), 12 * KN, (i / 7 + .05) % 1, 0, z, R.choice([-1, 1]) * 90))

# sailing: dinghies and keelboats reaching to and fro off each club
for (x, y), r, n, big in [((43000, 31900), 700, 16, 4), ((44600, 42400), 500, 8, 4), ((26650, 50650), 420, 6, 3), ((19600, 30100), 450, 5, 3), ((5000, 36400), 420, 4, 3), ((38000, 30150), 600, 4, 4)]:
    zone = Point(x, y).buffer(r * 1.7).difference(LAND.buffer(45)).difference(FIELD.buffer(30)); zone = min(shapely.get_parts(zone), key=lambda g: g.distance(Point(x, y))); got = 0
    for k in range(400):
        if got == n + big: break
        kind = 'dinghy' if got < n else 'yacht'; l = r * R.uniform(.35, .8) * (1.5 if kind == 'yacht' else 1); a = R.uniform(-.5, .5) + (math.pi if R.random() < .5 else 0); w = l * R.uniform(.25, .5); c = zone.centroid if R.random() < .3 else Point(x + R.gauss(0, r * .5), y + R.gauss(0, r * .5))
        q = np.array([(l * .5, w * .1), (l * .1, w * .5), (-l * .45, w * .35), (-l * .5, -w * .2), (-l * .05, -w * .5), (l * .4, -w * .35), (l * .5, w * .1)]) @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]) + [c.x, c.y]; q = smooth(q, True)
        if zone.contains(LineString(q)): go(q, LOOP, kind, 1, R.uniform(3, 5) if kind == 'dinghy' else R.uniform(4, 6.5)); got += 1
    if got < n + big: print('  only', got, 'of', n + big, 'sailing boats fit at', x, y)

# --- at anchor. The mix follows what each anchorage is for, and nobody anchors on a ferry line
MIX = {'Petroleum': 'crude product product product bunker lpg membrane moss', 'Bunkering': 'bulker bulker ultra feeder crude product product cargo cars membrane', 'Holding': 'bulker product feeder cargo ultra', 'General': 'bulker cargo feeder product', 'Small Craft': 'tug bunker bunker cargo', 'Laid-Up': 'bulker cargo product cars',
       'Special': 'cargo cars bulker', 'Quarantine': 'bulker cargo product', 'Barge': 'tug bunker', 'Man-of-War': 'frigate', 'Reserved': 'bulker', 'Pauh': 'cargo bulker lpg'}
ways = shapely.union_all([LineString(p) for (p, h) in routes if h != LOOP]); shapely.prepare(ways); tours = shapely.union_all([LineString(p).buffer(70) for (p, h) in routes if h == LOOP]); shapely.prepare(tours); lanes = shapely.union_all([LineString(p).buffer(420) for p in (WEST, EAST)])
anchored = Counter()
for i, t, g in of('seamark:type', 'anchorage'):
    name = t.get('seamark:name', ''); kinds = next((v for k, v in MIX.items() if k in name), 'bulker cargo product feeder').split()
    if 'Explosive' in name or g.geom_type != 'LineString' or not g.is_ring: continue
    z = Polygon(g).buffer(0).intersection(box(X0 + 300, Y0 + 300, X0 + NX * TILE - 300, Y0 + NY * TILE - 300)).difference(LAND.buffer(150)).difference(lanes)
    if z.is_empty: continue
    small = 'Small Craft' in name or 'Barge' in name; gap = 330 if small else 640; most = 1 if 'Man-of-War' in name else 14 if small else 11; x0, y0, x1, y1 = z.bounds; mine = []
    for _ in range(500):
        if len(mine) >= most: break
        k = R.choice(kinds); s = R.uniform(.82, 1.04) * (.75 if k in ('ultra', 'crude') and R.random() < .5 else 1); x, y = R.uniform(x0, x1), R.uniform(y0, y1); a = TIDE + R.gauss(0, .13); h = hull(x, y, a, k, s, 25)
        if not z.contains(h) or any((x - u) ** 2 + (y - v) ** 2 < gap ** 2 for u, v in mine) or not clear(h) or ways.distance(h) < 110 or tours.intersects(h): continue
        put(x, y, a, k, s); mine.append((x, y)); anchored[k] += 1
        if 'Bunkering' in name and R.random() < .28:                 # a bunker tanker alongside, filling it up
            o = (KINDS[k][1] * s + KINDS['bunker'][1]) / 2 + 2.5; side = R.choice([-1, 1]); u = R.uniform(-.15, .15) * KINDS[k][0]; w = (x + u * math.cos(a) - side * o * math.sin(a), y + u * math.sin(a) + side * o * math.cos(a))
            if clear(hull(*w, a, 'bunker', 1, .2)): put(*w, a, 'bunker'); anchored['bunker'] += 1
print('in port', port, 'in marinas', marina, 'at anchor', sum(anchored.values()), dict(anchored)); print('found no room for', dropped)

# --- fish farms: a raft the size of the mapped outline
farms = []
for i, t, g in FARMS:
    if g.geom_type == 'Point': c, l, w, a = g, 40, 25, 0.
    else:
        q = shapely.minimum_rotated_rectangle(g)
        if q.geom_type != 'Polygon': continue
        p = np.array(q.exterior.coords); e = p[1] - p[0], p[2] - p[1]; e = sorted(e, key=lambda v: -np.hypot(*v)); l, w = np.hypot(*e[0]), np.hypot(*e[1]); a = math.atan2(e[0][1], e[0][0]); c = q.centroid
    if l > 160: continue                                           # an outline round a whole group of farms
    farms.append((c.x, c.y, a % (2 * math.pi), max(l, 10), max(w, 8), R.randrange(256), int('building' in t or t.get('seamark:hulk:category') == 'floating_restaurant')))
print('fish farms', len(farms), 'median size', np.median([f[3:5] for f in farms], 0).round())

# --- checks: nothing aground
bad = []
for r, k, _, v, ph, _, z, off in movers:
    p, how = routes[r]; g = LineString(p); need = KINDS[list(KINDS)[k]][1] / 2 * z + abs(off) * (how == PASS)
    mid = shapely.ops.substring(g, 150, g.length - 150) if how != LOOP and g.length > 400 else g
    if mid.distance(LAND) < need or mid.distance(FIELD) < 1: bad.append((list(KINDS)[k], how, r, [round(c) for c in shapely.ops.nearest_points(mid, LAND)[0].coords[0]]))
print('courses', len(routes), 'under way', len(movers), Counter(list(KINDS)[m[1]] for m in movers)); print('courses that touch land', sorted({b[2]: b for b in bad}.values(), key=lambda b: b[2]))

q8 = lambda v: np.round(np.asarray(v) * 8).astype(int); turn = lambda v: np.round(np.asarray(v) / (2 * math.pi) * 4096).astype(int) & 4095
S = sorted(still, key=lambda s: (s[3], s[0])); S, M, F = np.array(S), np.array(movers), np.array(farms); routes = [(shapely.get_coordinates(shapely.segmentize(LineString(p), 25)) if lift(shapely.get_coordinates(shapely.segmentize(LineString(p), 25))).any() else p, h) for p, h in routes]; P = np.concatenate([p for p, _ in routes]); K = np.array(list(KINDS.values()))
body = cols(np.round(K[:, 0] * 10).astype(int), np.round(K[:, 1] * 10).astype(int), q8(S[:, 0]), q8(S[:, 1]), turn(S[:, 2]), S[:, 3].astype(int), S[:, 4].astype(int), np.round(S[:, 5] * 100).astype(int), q8(lift(S[:, :2])), [len(p) for p, _ in routes], [h for _, h in routes], q8(P[:, 0]), q8(P[:, 1]), q8(lift(P)),
            M[:, 0].astype(int), M[:, 1].astype(int), M[:, 2].astype(int), np.round(M[:, 3] * 100).astype(int), np.round(M[:, 4] * 4096).astype(int), M[:, 5].astype(int), np.round(M[:, 6] * 100).astype(int), np.round(M[:, 7] * 10).astype(int),
            q8(F[:, 0]), q8(F[:, 1]), turn(F[:, 2]), np.round(F[:, 3] * 10).astype(int), np.round(F[:, 4] * 10).astype(int), F[:, 5].astype(int), F[:, 6].astype(int))
v = write('ships.bin', [MAGIC, len(K), len(S), len(routes), len(P), len(M), len(F)], body); f = f'{OUT}/manifest.json'
if os.path.exists(f): m = json.load(open(f)); m['ships'] = v; json.dump(m, open(f + '.next', 'w'), separators=(',', ':')); os.replace(f + '.next', f)
if '--dump' in sys.argv: pickle.dump(dict(taken=taken, still=still, routes=routes, farms=farms), open(sys.argv[-1], 'wb'))
