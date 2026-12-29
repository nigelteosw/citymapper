"""How each junction on the ground looks, against the kerbs LTA surveyed. Run from pipeline/ as `python -m roads.looks` after roads.audit.
Nodes closer than 30 m that short roads join count as one junction. Writes data/work/looks.pkl: {junction: measures}."""
import pickle
from collections import defaultdict
import numpy as np
import shapely
from common import *
from roads.kerbs import fetch
from roads.network import SURFACE

T = Terrain(); ROAD = ('service', 'minor', 'major', 'express')


def solid(g): v = shapely.get_parts(g); return v[shapely.get_type_id(v) == 3]


def clean(g): return shapely.multipolygons(solid(shapely.make_valid(g)))


def whole(gs):
    """One area from many, without the stray lines and points that joining them leaves."""
    v = shapely.get_parts(shapely.union_all(gs, grid_size=.01)); return shapely.union_all(v[shapely.get_type_id(v) == 3]) if (shapely.get_type_id(v) == 3).any() else shapely.Polygon()


def group(A):
    """Junction nodes that belong together, as at a crossing of dual carriageways: {node: its group}."""
    real = {n for n, es in A['ends'].items() if len(es) > 2}; up = {n: n for n in real}
    def root(n):
        while up[n] != n: up[n] = up[up[n]]; n = up[n]
        return n
    for j, (a, b, *_) in enumerate(A['E']):
        if a in real and b in real and A['length'][j] < 30: up[root(a)] = root(b)
    out = defaultdict(list)
    for n in real: out[root(n)].append(n)
    return out


def main():
    A = pickle.load(open(f'{WORK}/audit.pkl', 'rb')); G = pickle.load(open(f'{WORK}/ground.pkl', 'rb')); E = A['E']; J = group(A); at = {}
    for n, es in A['ends'].items(): j, e = es[0]; at[n] = E[j][2][-1 if e else 0]
    P = np.concatenate([np.asarray(G['polys'][k], dtype=object) for k in ROAD]); C = np.repeat(np.arange(4), [len(G['polys'][k]) for k in ROAD]); tree = shapely.STRtree(P); a, b, lv = fetch(); kerbs = shapely.linestrings(np.stack([a, b], 1))[lv == 0]; kt = shapely.STRtree(kerbs)
    q, info, m = G['marks']; k = (m == 25); Q = shapely.polygons(q[k]); I = info[k]; qt = shapely.STRtree(Q); out = {}
    for g, ns in J.items():
        p = np.array([at[n] for n in ns]); 
        if np.abs(p[:, 2] - T(p[:, 0], p[:, 1]) - SURFACE).max() > .6: continue          # on a bridge or in a tunnel
        half = max(E[j][3][4] / 8 for n in ns for j, _ in A['ends'][n]); zone = shapely.union_all([shapely.Point(x).buffer(half + 9, quad_segs=6) for x in p[:, :2]]); k = tree.query(zone, predicate='intersects')
        if not len(k): out[g] = dict(bare=True); continue
        g_ = shapely.make_valid(P[k]); road = clean(whole(g_)); f = {}; 
        holes = [shapely.Polygon(r) for part in shapely.get_parts(road) if part.geom_type == 'Polygon' for r in part.interiors]; holes = [h for h in holes if h.intersects(zone)]
        f['sliver'] = sum(1 for h in holes if .05 < h.area < 6 or h.area >= 6 and shapely.buffer(h, -.45).is_empty)
        filled = road.buffer(.6, join_style='mitre').buffer(-.6, join_style='mitre'); f['notch'] = sum(1 for x in solid(shapely.difference(clean(filled), road, grid_size=.01)) if x.area > .25 and x.intersects(zone))
        # a shade of asphalt that ends in the middle of the road: seams between classes, and between lined strips and bare road
        cls = whole(g_[C[k] == C[k].max()]); inner = zone & road.buffer(-1.2); seam = shapely.length(cls.boundary & inner)
        s = qt.query(zone, predicate='intersects'); st = I[s] >> 20 & 15; strips = Q[s][st < 5]
        lined = whole(shapely.make_valid(strips)) if len(strips) else None; f['seam'] = seam + (shapely.length(lined.boundary & inner & road.buffer(-1.2)) if lined is not None else 0)
        # against the survey
        edge = road.boundary & zone; L = shapely.length(edge)
        if L > 4:
            x = shapely.points(np.concatenate([shapely.get_coordinates(shapely.line_interpolate_point(l, np.arange(.4, max(l.length, .5), .8))) for l in shapely.get_parts(shapely.line_merge(edge) if edge.geom_type != 'LineString' else edge) if l.geom_type == 'LineString'] or [np.zeros((0, 2))]))
            i, d = kt.query_nearest(x, max_distance=5, return_distance=True, all_matches=False); far = np.full(len(x), np.inf); far[i[0]] = d; near = np.isfinite(far); f['known'] = float(near.mean()) if len(x) else 0; f['off'] = float((far[near] > .5).mean()) if near.any() else 0
        kk = kt.query(zone, predicate='intersects'); ln = kerbs[kk]; buried = shapely.length(ln & (road.buffer(-.7) & zone)).sum() if len(kk) else 0; f['buried'] = float(buried); f['kerb'] = float(shapely.length(ln & zone).sum()) if len(kk) else 0.
        f['cls'] = max(E[j][3][0] for n in ns for j, _ in A['ends'][n]); f['nodes'] = len(ns); f['xy'] = p[:, :2].mean(0).round(1).tolist(); f['z'] = float(p[0, 2]); out[g] = f
    pickle.dump(out, open(f'{WORK}/looks.pkl', 'wb')); V = [f for f in out.values() if 'xy' in f]; print('junctions', len(J), 'on the ground', len(V))
    for c in range(3):
        v = [f for f in V if f['cls'] == c]; n = len(v); share = lambda t: f'{100 * sum(map(t, v)) / n:.0f}%'
        print(('minor', 'major', 'express')[c], n, 'sliver', share(lambda f: f['sliver'] > 0), 'notch', share(lambda f: f['notch'] > 1), 'seam > 8 m', share(lambda f: f['seam'] > 8), '> 25 m', share(lambda f: f['seam'] > 25), 'kerb known', share(lambda f: f.get('known', 0) > .5), 'edges off by .5 m for a quarter', share(lambda f: f.get('known', 0) > .5 and f['off'] > .25), 'for half', share(lambda f: f.get('known', 0) > .5 and f['off'] > .5), 'asphalt over kerb > 4 m', share(lambda f: f['buried'] > 4),
              'off median', round(float(np.median([f.get('off', 0) for f in v if f.get('known', 0) > .5])), 2))


if __name__ == '__main__': main()
