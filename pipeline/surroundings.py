"""What the station planner must know about the city, written into its station data (public/sg-mrt/data/network.json, in its own metres, x east, z south):
`subways`, the mapped pedestrian underpasses near a way in, and `blocked`, the outlines of roads and buildings a stairwell must not open in, inside by the
even-odd rule. vendor/sg-mrt/js/station/subway.js puts stairs in a long straight leg of an underpass at a way out; where their mouth would open on blocked
ground that leg is moved sideways to the nearest clear strip. mouths.js keeps the other stairs clear. Run after ground.py and before shells.ts."""
import json

import geopandas as gpd
import numpy as np
import shapely
from common import ROOT, WORK
from exits import Ground
from stations import entrance

NET, EAST, NORTH = f'{ROOT}/public/sg-mrt/data/network.json', 26495.5, 37133.9        # as in src/rail/station/refit.ts
NEAR, LONG = 40, 20                                                            # from a way in to the line, and the shortest line kept
LEG, MOUTH, WIDE, ASIDE = 20, 10, 3.3, 9                                        # a leg long enough for stairs, the length and half width of its opening, how far it may be moved
ROUND = 100                                                                    # how far round a way in blocked ground is listed

G = Ground()
B = gpd.read_parquet(f'{WORK}/buildings.parquet'); B = B[B.keep & (B.base <= 0) & (B.kind != 'roof')]; H = B.h.values; K = B.kind.values; T = B.t.values; walls = B.geometry.values; tree_b = shapely.STRtree(walls)


def blocked(exits):
    """Roads at street level and buildings round the ways in, but for the buildings that are the ways in themselves."""
    P = shapely.points(exits); disc = shapely.union_all(shapely.buffer(P, ROUND, quad_segs=4)); own = {int(k) for p in P for k in tree_b.query(p, predicate='dwithin', distance=3) if entrance(K[k], walls[k].area, H[k], T[k])}
    solid = [walls[k] for k in tree_b.query(disc, predicate='intersects') if k not in own and K[k] != 'transport']
    lanes = [G.lanes[k] for k in G.tree.query(disc, predicate='intersects') if abs(G.z[k] - float(G.T(*shapely.get_coordinates(shapely.centroid(shapely.intersection(G.lanes[k], disc)))[0]))) < 3]
    shape = shapely.simplify(shapely.intersection(shapely.union_all(shapely.make_valid(np.array(solid + lanes))), disc), .3); out = []
    for q in shapely.get_parts(shape):
        if q.geom_type == 'Polygon' and q.area > 4: out += [q.exterior, *(h for h in q.interiors if shapely.Polygon(h).area > 4)]
    return [[v for x, y in shapely.get_coordinates(r)[:-1] for v in (round(float(x) - EAST, 1), round(NORTH - float(y), 1))] for r in out]


def unit(a, b): d = b - a; return d / np.hypot(*d)


def clear(P, exits):
    """A line whose last leg, if stairs in it can lead up to one of the exits, comes up on clear ground."""
    corner, end = P[-2], P[-1]; h = unit(corner, end); n = np.array([-h[1], h[0]]); long = np.hypot(*(end - corner))
    if long < LEG: return P
    near = [e for e in exits if np.hypot(*(e - end)) < 14 or 0 < (e - end) @ h < 30 and abs((e - end) @ n) < 4]
    if not near: return P
    e = min(near, key=lambda q: np.hypot(*(q - end))); ahead = (e - end) @ h; top = corner + h * (long + (ahead if ahead > 0 and abs((e - end) @ n) < 4 else 0)); side = np.sign((e - end) @ n) or 1
    for k in sorted(np.arange(-ASIDE, ASIDE + .1, .5), key=lambda k: (abs(k), -k * side)):
        t = top + n * k; mouth = shapely.LineString([t - h * MOUTH, t + h * 4]).buffer(WIDE, cap_style='flat')
        walls = [b for b in G.B[G.walls.query(mouth, predicate='intersects')] if not b.contains(shapely.Point(e))]
        if not walls and not G.roads(mouth, float(G.T(*t))): return np.vstack([P[:-2], corner + n * k, end + n * k])
    return P


L = gpd.read_parquet(f'{WORK}/lines.parquet'); tags = [json.loads(t) for t in L.tags]
keep = [i for i, t in enumerate(tags) if t.get('highway') in ('footway', 'corridor', 'pedestrian', 'path') and t.get('tunnel') == 'yes' and L.geometry.values[i].length >= LONG]
lines = L.geometry.values[keep]; tree = shapely.STRtree(lines); net = json.load(open(NET)); n = 0
for s in net['stations'].values():
    near = sorted({int(k) for e in s['exits'] for k in tree.query(shapely.Point(EAST + e['x'], NORTH - e['z']), predicate='dwithin', distance=NEAR)}); s.pop('subways', None)
    ex = [np.array([EAST + e['x'], NORTH - e['z']]) for e in s['exits']]; s['blocked'] = blocked(ex) if ex else []
    if near: n += 1; s['subways'] = [[[round(float(x) - EAST, 1), round(NORTH - float(y), 1)] for x, y in clear(clear(shapely.get_coordinates(shapely.simplify(lines[k], .8)), ex)[::-1], ex)[::-1]] for k in near]
open(NET, 'w').write(json.dumps(net, separators=(',', ':'), ensure_ascii=False))
print(n, 'stations with a mapped underpass near')
