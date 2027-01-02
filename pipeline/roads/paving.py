"""All the road on the ground, laid by one rule for the whole island: no junction is special, and none is drawn by hand.

Each road keeps its steady width up to where it meets the others, and the corners between them are rounded as wide as their class and angle call for: that
is the plan. Then LTA's kerb lines correct it. The plan's outline and the kerbs together cut the ground into faces. A face inside the plan that kerbs close
off from every lane is an island or a verge, and goes; a face outside that lies open to the road and is otherwise bounded by kerbs is a turning lane, a bay or
a wider corner, and comes in. So where the survey is whole the road follows it, where it has gaps the plan closes them, and where there is none the plan stands."""
import gc
import os
from collections import Counter, defaultdict
from multiprocessing import get_context
import numpy as np
import shapely
from scipy.spatial import cKDTree
from common import *
from roads import islands
from roads.kerbs import fetch

ROAD = ('service', 'minor', 'major', 'express')
CORNER = dict(service=3., minor=5., major=8., express=9.)                  # metres: how wide the corner between two roads is rounded, by the smaller of them
ARM, CHUNK = 32., 40.                                                      # metres of each road that its corners are planned on, and that are laid in one piece
SIDE, MARGIN = 250., 32.                                                   # the squares the island is worked through in, and how far round each one looks
BACKED, LARGE, DEEP, DEPTH = .75, 500., 9., 6.                             # how much of a bay's outline must be kerb, the most it may cover, how wide it may be, and how far it may reach from the road
POCKET, SCRAP = 320., 40.                                                  # square metres shut in between roads that are paved: beside a kerb, and anywhere
LEAST, GAP, HEART = 1.6, 1.2, 6.                                                     # metres: half the narrowest road, the breaks in the kerb lines that are closed, and how far past the widest road one asphalt covers a junction
ISLE = .3                                                                  # the least of an island that must lie clear of the lanes for any of it to be left: cars would drive over the rest, since the lines of the map run through a few


def solid(g): v = shapely.get_parts(g); return v[shapely.get_type_id(v) == 3]
def clean(g): return shapely.multipolygons(solid(shapely.make_valid(g)))
def whole(gs): return clean(shapely.union_all(shapely.make_valid(np.asarray(gs, dtype=object)), grid_size=.01))


def rounding(deg, cls):
    """How wide to round the corner between two roads that part by this angle: full at a right angle, hardly at all where one slips off the other."""
    return CORNER[cls] * np.interp(deg, [25, 70, 150, 172], [.12, 1, 1, 0])


def survey():
    """The kerbs on the ground, with the small breaks in their lines closed."""
    a, b, lv = fetch(); a, b = a[lv == 0], b[lv == 0]; ends, n = np.unique(np.round(np.r_[a, b], 2), axis=0, return_counts=True); loose = ends[n == 1]; t = cKDTree(loose); d, k = t.query(loose, k=2, distance_upper_bound=GAP)
    i = np.nonzero(np.isfinite(d[:, 1]))[0]; j = k[i, 1]; one = np.unique(np.sort(np.c_[i, j], 1), axis=0); print('kerb pieces', len(a), 'breaks closed', len(one)); return np.r_[shapely.linestrings(np.stack([a, b], 1)), shapely.linestrings(np.stack([loose[one[:, 0]], loose[one[:, 1]]], 1))]


class Plan:
    """The roads as they would be laid out, before the survey has its say."""
    def __init__(s, NET, level):
        s.NET, s.at, s.wide = NET, defaultdict(list), {}; s.ids = [i for i in NET.K.ids if i not in NET.under and NET.cls[i] in CORNER]; s.parts = {i: level(i) for i in s.ids}
        for i in s.ids:
            d = NET.K.N.long[i]; n = len(NET.nodes[i])
            if len(NET.xy[i]) != n: continue
            for k, v in enumerate(NET.nodes[i]):
                if any(a - .1 <= d[k] <= b + .1 for a, b in s.parts[i]): s.at[v] += [(i, k, e) for e in (-1, 1) if 0 <= k + e < n]
        s.meets = {v for v, e in s.at.items() if sum(NET.cls[i] != 'service' for i, *_ in e) > 2}

    def width(s, i):
        """Left and right of way i, steady. Close to a junction a ray slips into the side road, so there the road goes by what it measures further off, and a short way between two by its lanes."""
        if i not in s.wide:
            K, N = s.NET.K, s.NET; u, l, r = K.steady(i, 1.5); cap = N.half[i] + (.5 if u[-1] < 2 * ARM else 1.5); d = N.long[i]; far = np.full(len(u), 99.); out = []
            if len(N.xy[i]) == len(N.nodes[i]):
                for k, v in enumerate(N.nodes[i]):
                    if v in s.meets: far = np.minimum(far, np.abs(u - d[k]))
            clear = far > 16
            for e in (l, r):
                top = max(np.quantile(e[clear], .8) + .4 if clear.sum() > 3 else cap, LEAST); out.append(np.minimum(e, top + np.interp(far, [0, 30], [0, 1]) * np.maximum(e - top, 0)))
            s.wide[i] = u, *out
        return s.wide[i]

    def strip(s, i, a, b):
        """Way i from a to b metres along it, square at both ends."""
        u, l, r = s.width(i); v = np.unique(np.r_[a, b, u[(u > a + .2) & (u < b - .2)]]); q, n = s.NET.K.line(i, v); return shapely.make_valid(shapely.Polygon(np.r_[q + n * np.interp(v, u, l)[:, None], (q - n * np.interp(v, u, r)[:, None])[::-1]]))

    def strips(s, i):
        out = []; long = s.NET.long[i][-1]
        for a, b in s.parts[i]:
            a, b = max(a - 1, 0) if a > .1 else a, min(b + 1, long)                        # laps a little under the ramp that takes over
            v = np.linspace(a, b, max(int(np.ceil((b - a) / CHUNK)), 1) + 1); out += [s.strip(i, x, min(y + .05, long)) for x, y in zip(v[:-1], v[1:]) if y - x > .2]
        return out

    def corners(s, node):
        """What to add at a node: a round hub, so that roads that meet at an angle leave no notch, and the corners between neighbours. As (area, class)."""
        N = s.NET; A = []; out = []
        for i, k, e in s.at[node]:
            d = N.long[i]; a, b = sorted((d[k], np.clip(d[k] + e * ARM, 0, d[-1]))); part = [(max(a, x), min(b, y)) for x, y in s.parts[i] if x - .1 <= d[k] <= y + .1]
            if not part or part[0][1] - part[0][0] < .5: continue
            a, b = part[0]; q, _ = N.K.line(i, np.array([d[k], np.clip(d[k] + e * 14, a, b)])); t = q[1] - q[0]; A.append((np.degrees(np.arctan2(t[1], t[0])), i, a, b, float(min(np.interp(d[k], s.width(i)[0], w) for w in s.width(i)[1:])), q[0]))
        if len(A) < 2: return out
        A.sort(key=lambda v: v[0]); rank = lambda i: ROAD.index(N.cls[i]); strip = [s.strip(i, a, b) for _, i, a, b, *_ in A]
        out.append((shapely.Point(A[0][5]).buffer(sorted(v[4] for v in A)[-2], quad_segs=6), sorted(rank(v[1]) for v in A)[-2]))
        for k, (t, i, *_) in enumerate(A):
            m = (k + 1) % len(A); j = A[m][1]; turn = (A[m][0] - t) % 360; c = min(rank(i), rank(j)); r = rounding(turn, ROAD[c]) if turn < 172 else 0
            if r < .3: continue
            both = shapely.union_all([strip[k], strip[m]], grid_size=.01); fill = shapely.difference(shapely.buffer(shapely.buffer(both, r, quad_segs=6), -r, quad_segs=6), both, grid_size=.01); out += [(f, c) for f in solid(fill) if f.area > .05]
        return out


def _under(G, drive):
    """For each shape, what of it lies under the lanes."""
    out = np.full(len(G), shapely.Polygon(), dtype=object)
    if not len(drive) or not len(G): return out
    i, j = shapely.STRtree(drive).query(G, predicate='intersects')
    for k in np.unique(i): out[k] = clean(shapely.union_all(drive[j[i == k]]))
    return out


def settle(plan, line, drive, kerbs, isle, rim, how, box):
    """The plan corrected by the kerbs: see the top of this file."""
    line_ = shapely.get_parts(shapely.union_all(np.r_[kerbs, shapely.get_parts(shapely.boundary(plan)), rim], grid_size=.02)); face = shapely.get_parts(shapely.polygonize(line_))
    if not len(face): return plan
    shapely.prepare(plan); at = shapely.point_on_surface(face); inside = shapely.intersects(plan, at); area = shapely.area(face); bound = shapely.boundary(face); long = shapely.length(bound); here = shapely.intersects(box, at)
    def wet(G, f, face=face): q = shapely.STRtree(G).query(face, predicate='intersects') if len(G) else np.zeros((2, 0), int); return np.bincount(q[0], f(shapely.intersection(face[q[0]], G[q[1]])), len(face))
    road = inside & ((wet(line, shapely.length) > 1.) | (wet(drive, shapely.area) > .6 * area))
    # where two faces touch, and how much of that is open ground rather than kerb. Every piece of line between crossings is a kerb or not, and has a face on either side
    far = shapely.length(line_); mid = shapely.line_interpolate_point(line_, .5, normalized=True); iskerb = np.zeros(len(line_), bool); iskerb[shapely.STRtree(kerbs).query(mid, predicate='dwithin', distance=.05)[0]] = True
    p_, f_ = shapely.STRtree(face).query(mid, predicate='dwithin', distance=.004); kerbed = np.bincount(f_, far[p_] * iskerb[p_], len(face)); o = np.argsort(p_, kind='stable'); p_, f_ = p_[o], f_[o]; two = np.nonzero(p_[1:] == p_[:-1])[0]; a, b, w = f_[two], f_[two + 1], far[p_[two]] * ~iskerb[p_[two]]
    a, b = np.minimum(a, b), np.maximum(a, b); pair, k = np.unique(a.astype(np.int64) * len(face) + b, return_inverse=True); open_ = np.bincount(k, w, len(pair)); a, b = pair // len(face), pair % len(face); k = open_ > .4; a, b, open_ = a[k], b[k], open_[k]
    while True:                                                            # what is in the plan and open to the road is road
        new = np.zeros(len(face), bool); new[b[road[a]]] = True; new[a[road[b]]] = True; new &= inside & ~road
        if not new.any(): break
        road |= new
    how['islands and verges left out'] += int((here & inside & ~road & (area > 1)).sum())
    able = ~inside & (area < LARGE) & (2 * area / long < DEEP) & ~shapely.intersects(face, shapely.union_all(rim))
    for turn in range(3):
        gate = np.zeros(len(face)); np.add.at(gate, b[road[a]], open_[road[a]]); np.add.at(gate, a[road[b]], open_[road[b]]); new = able & ~road & (gate > .8) & (kerbed > BACKED * (long - gate)) & (area < np.minimum(DEPTH, 1.3 * gate) * gate)
        # what roads close in between them, as at the mouth of a divided side road, is road too, unless it is large or the survey has nothing to say there
        new |= ~inside & ~road & ~shapely.intersects(face, shapely.union_all(rim)) & ((gate > .55 * long) & (area < POCKET) & (kerbed > 1) | (gate > .9 * long) & (area < SCRAP))
        if not new.any(): break
        road |= new; how['bays and turning lanes taken in'] += int((here & new & (area > 1)).sum())
    got = clean(shapely.union_all(face[road], grid_size=.01).buffer(.5, quad_segs=3).buffer(-.9, quad_segs=3).buffer(.4, quad_segs=3))
    got = np.array([shapely.Polygon(p.exterior, [h for h in p.interiors if shapely.Polygon(h).area > 3]) for p in solid(got)], dtype=object); got = clean(shapely.union_all(got)) if len(got) else plan
    if len(isle):
        whole_ = shapely.area(isle); free = np.array([shapely.difference(a, b) for a, b in zip(isle, _under(isle, drive))], dtype=object); keep = []
        for p, a in zip(free, whole_):                                   # what lanes leave of an island stays one, if it is enough to be seen and stood on
            for q in solid(shapely.make_valid(p)):
                if q.area > a * .9: keep.append(q); continue
                q = q.buffer(-.6, quad_segs=3).buffer(.6, quad_segs=3); keep += [v for v in solid(q) if v.area > max(ISLE * a, 5.)]
        isle = np.array(keep, dtype=object); how['islands cut out'] += int(shapely.intersects(box, shapely.point_on_surface(isle)).sum()) if len(isle) else 0
    return clean(shapely.difference(got, shapely.union_all(isle), grid_size=.01)) if len(isle) else got


W = {}                                                                     # what the workers share


def _way(i): return i, W['plan'].strips(i)
def _node(v): return W['plan'].corners(v)


def _square(t):
    how = Counter(); x, y = t; box = shapely.box(x - .05, y - .05, x + SIDE + .05, y + SIDE + .05); zone = shapely.box(x - MARGIN, y - MARGIN, x + SIDE + MARGIN, y + SIDE + MARGIN); out = {c: [] for c in ROAD}; P, C, T_ = W['legs']; k = T_.query(zone, predicate='intersects')
    if not len(k): return out, how
    L, LT = W['mid']; D, DT = W['lane']; K, KT = W['kerb']; I, IT = W['isle']; H, HC, HT = W['heart']; plan = clean(shapely.intersection(whole(P[k]), zone)); q = KT.query(zone, predicate='intersects'); m = LT.query(zone, predicate='intersects')
    road = settle(plan, L[m], D[DT.query(zone, predicate='intersects')], shapely.intersection(K[q], zone), I[IT.query(zone, predicate='intersects')], shapely.get_parts(zone.boundary), how, box) if len(q) else plan
    road = clean(shapely.intersection(shapely.simplify(road, .04), box)); left = road; c_ = C[k]; h = HT.query(box, predicate='intersects'); mine = {}
    for c in np.unique(c_):                                                # each road in its own asphalt, the larger one on top, and a junction in the largest's
        g = np.r_[P[k[c_ == c]], H[h[HC[h] == c]]]; g = g[shapely.intersects(g, box)]
        if len(g): mine[c] = clean(shapely.intersection(road, whole(g).buffer(.1, quad_segs=1))); left = clean(shapely.difference(left, mine[c], grid_size=.01))
    for e in solid(left):                                                  # what came in later goes with the largest road it lies against
        if e.area < .005: continue
        d = shapely.distance(P[k], e); c = max(c_[d < d.min() + .05]); mine[c] = clean(shapely.union_all([mine.get(c, shapely.MultiPolygon()), clean(shapely.intersection(e.buffer(.1, quad_segs=1), road))], grid_size=.01))
    for c, g in mine.items(): out[ROAD[c]] += [q for q in solid(shapely.make_valid(g)) if q.area > .02]
    return out, how


def lay(NET, polys, level, extra=(), only=None, jobs=int(os.environ.get('JOBS', 3))):
    """Lays polys' roads anew, in place. `extra` is more paving for service roads; `only` limits the work to the squares round some points, for trying things out."""
    plan = W['plan'] = Plan(NET, level); ids = plan.ids; nodes = [v for v, e in plan.at.items() if len({i for i, *_ in e}) > 1]
    if only is not None:
        near = shapely.union_all(shapely.buffer(shapely.points(only), 400)); shapely.prepare(near); ids = [i for i in ids if shapely.intersects(near, shapely.linestrings(NET.xy[i][:, :2]))]; on = set(ids); nodes = [v for v in nodes if plan.at[v][0][0] in on]
    run = [(i, u, v) for i in ids for u, v in plan.parts[i] if v - u > .5]; mid = np.array([shapely.LineString(NET.xy[i][:, :2]) if u < .01 and v > NET.long[i][-1] - .01 else shapely.ops.substring(shapely.LineString(NET.xy[i][:, :2]), u, v) for i, u, v in run]); W['mid'] = mid, shapely.STRtree(mid)
    lane = shapely.buffer(mid, [max(NET.half[i] - .5, 1.3) for i, *_ in run], cap_style='flat', join_style='round'); W['lane'] = lane, shapely.STRtree(lane); K = survey(); W['kerb'] = K, shapely.STRtree(K); isle = islands.outlines(); W['isle'] = isle, shapely.STRtree(isle); ctx = get_context('fork'); how = Counter()
    hub = [(plan.at[v], max(ROAD.index(NET.cls[i]) for i, *_ in plan.at[v])) for v in plan.meets]; H = shapely.buffer(shapely.points([NET.xy[e[0][0]][e[0][1]][:2] for e, _ in hub]), [max(NET.half[i] for i, *_ in e) + HEART for e, _ in hub], quad_segs=4); W['heart'] = H, np.array([c for _, c in hub]), shapely.STRtree(H)
    gc.collect(); gc.freeze()                                               # so that the workers share what is loaded
    with ctx.Pool(jobs) as pool: strips = pool.map(_way, ids, 400); corner = pool.map(_node, nodes, 400)
    print('roads planned:', len(ids), 'ways and', len(nodes), 'places where they meet', flush=True)
    P = [p for _, v in strips for p in v] + [p for v in corner for p, _ in v] + list(extra); C = [ROAD.index(NET.cls[i]) for i, v in strips for _ in v] + [c for v in corner for _, c in v] + [0] * len(extra)
    P, C = np.array(P, dtype=object), np.array(C); k = shapely.area(P) > .01; P, C = P[k], C[k]; W['legs'] = P, C, shapely.STRtree(P); cell = lambda v: np.floor(v / SIDE).astype(int); b = shapely.bounds(P); squares = {(x, y) for x0, y0, x1, y1 in cell(b) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
    if only is not None: squares = {(int(x), int(y)) for px, py in only for x in range(int((px - 60) // SIDE), int((px + 60) // SIDE) + 1) for y in range(int((py - 60) // SIDE), int((py + 60) // SIDE) + 1)}
    new = {c: [] for c in ROAD}
    with ctx.Pool(jobs) as pool:
        for n, (got, h) in enumerate(pool.imap_unordered(_square, [(x * SIDE, y * SIDE) for x, y in sorted(squares)], 8)):
            how += h
            if n % 1000 == 999: print(n + 1, 'of', len(squares), 'squares', flush=True)
            for c in ROAD: new[c] += got[c]
    for c in ROAD: polys[c] = new[c]
    gc.unfreeze(); print('roads laid in', len(squares), 'squares, junctions', len(plan.meets), dict(how), {c: round(sum(p.area for p in new[c]) / 1e6, 2) for c in ROAD}, 'sq km'); W.clear()
