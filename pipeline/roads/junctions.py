"""Every junction as one piece of road. Roads are laid as strips between their kerbs, and where strips meet they leave grass between them, cover
islands and cut corners. Here the strips give way, inside each junction, to the area that LTA's kerb lines enclose around the roads' centre lines.
Where the survey leaves that area open, the strips are kept and joined instead: slivers filled and corners rounded."""
from collections import Counter, defaultdict
import numpy as np
import shapely
from common import *
from roads.kerbs import fetch

ROAD = ('minor', 'major', 'express'); REACH, NEAR, LAP = 11., 30., .3      # how far past the crossing road a junction goes, how short a road joins two into one, and how far the piece laps over the strips


def solid(g): v = shapely.get_parts(g); return v[shapely.get_type_id(v) == 3]
def clean(g): return shapely.multipolygons(solid(shapely.make_valid(g)))
def whole(gs): return clean(shapely.union_all(shapely.make_valid(np.asarray(gs, dtype=object)), grid_size=.01))


def find(NET, level):
    """Junctions on the ground: lists of (x, y, reach, class). level(i) gives the stretches of way i on the ground."""
    at = defaultdict(list); stubs = []
    for i in NET.K.ids:
        if NET.cls[i] not in ROAD or i in NET.under: continue
        d = NET.K.N.long[i]; n = len(NET.nodes[i]); parts = level(i)
        for k, v in enumerate(NET.nodes[i]):
            if len(NET.xy[i]) != n or not any(a - .1 <= d[k] <= b + .1 for a, b in parts): continue
            at[v] += [(i, k)] * (1 if k in (0, n - 1) else 2)
    real = {v for v, w in at.items() if len(w) > 2}; up = {v: v for v in real}
    def root(v):
        while up[v] != v: up[v] = up[up[v]]; v = up[v]
        return v
    for i in {i for v in real for i, _ in at[v]}:
        k = [k for k, v in enumerate(NET.nodes[i]) if v in real]; d = NET.K.N.long[i]
        for a, b in zip(k[:-1], k[1:]):
            if d[b] - d[a] < NEAR: up[root(NET.nodes[i][a])] = root(NET.nodes[i][b])
    group = defaultdict(list)
    for v in real: i, k = at[v][0]; group[root(v)].append((*NET.xy[i][k], max(NET.half[j] for j, _ in at[v]), max(ROAD.index(NET.cls[j]) for j, _ in at[v])))
    return list(group.values())


def shape(NET, polys, level):
    """Changes polys in place, and returns the junctions' areas."""
    J = find(NET, level); P = {c: np.asarray(polys[c], dtype=object) for c in ROAD}; T_ = {c: shapely.STRtree(P[c]) for c in ROAD}; a, b, lv = fetch(); kerb = shapely.linestrings(np.stack([a, b], 1))[lv == 0]; KT = shapely.STRtree(kerb)
    bits = [(shapely.LineString(np.c_[[np.interp([u, v], NET.K.N.long[i], NET.xy[i][:, c]) for c in (0, 1)]].T) if len(NET.xy[i]) == 2 else shapely.ops.substring(shapely.LineString(NET.xy[i]), u, v), NET.half[i]) for i in NET.K.ids if NET.cls[i] in ROAD and i not in NET.under for u, v in level(i) if v - u > .5]
    mid = np.array([l for l, _ in bits]); lane = shapely.buffer(mid, [max(h - .5, 1.3) for _, h in bits], cap_style='flat', join_style='round'); MT = shapely.STRtree(mid)      # where the survey's kerbs cut into a lane, the lane stays
    zones = np.array([shapely.union_all(shapely.buffer(shapely.points([q[:2] for q in g]), [q[2] + REACH for q in g], quad_segs=6)) for g in J]); inner = shapely.buffer(zones, -LAP); how = Counter(); new = {c: [] for c in ROAD}; cut = []
    for g, zone, core in zip(J, zones, inner):
        top = ROAD[max(q[3] for q in g)]; parts = [P[c][T_[c].query(zone, predicate='intersects')] for c in ROAD]; parts = np.concatenate(parts)
        if not len(parts): cut.append(None); continue
        now = clean(shapely.intersection(whole(parts), zone)); k = KT.query(zone, predicate='intersects'); area = None
        if len(k) > 3:
            faces = shapely.get_parts(shapely.polygonize(shapely.get_parts(shapely.union_all(np.r_[kerb[k], shapely.get_parts(zone.boundary)], grid_size=.02)))); line = shapely.union_all(mid[MT.query(zone, predicate='intersects')])
            on = shapely.length(shapely.intersection(faces, line)) > 2.5
            if on.any():
                area = clean(shapely.intersection(whole(faces[on]), zone)); miss = shapely.difference(area, now).area
                if miss > .3 * area.area or shapely.difference(now, area).area > .4 * now.area: area = None
                else: area = clean(shapely.intersection(shapely.union_all([area, now.intersection(shapely.union_all(lane[MT.query(zone, predicate='intersects')]))], grid_size=.01).buffer(1.2, quad_segs=4).buffer(-1.2, quad_segs=4), zone))
        how['kerbs' if area is not None else 'joined'] += 1
        if area is None:                                                # rounded corners of 3 m, and nothing narrower than that left between two roads
            area = clean(shapely.intersection(now.buffer(3., quad_segs=4).buffer(-3., quad_segs=4).union(now), zone))
        rest = solid(shapely.get_parts(shapely.make_valid(shapely.difference(now, area)))); rim = shapely.buffer(zone.boundary, .05); keep = shapely.length(shapely.intersection(shapely.boundary(rest), rim)) > 2.5 if len(rest) else []
        if np.any(keep): area = clean(shapely.union_all([area, *rest[keep]], grid_size=.01))            # another road that only passes by the edge of the junction
        cut.append(core); new[top] += list(solid(shapely.simplify(area, .04)))
    use = np.array([c for c in cut if c is not None], dtype=object); tree = shapely.STRtree(use)
    for c in ROAD:
        p = shapely.make_valid(P[c]); i, j = tree.query(p, predicate='intersects'); hit = np.unique(i); take = defaultdict(list)
        for x, y in zip(i, j): take[x].append(y)
        left = [q for x in hit for q in solid(shapely.difference(p[x], shapely.union_all(use[take[x]]))) if q.area > .02]; keep = np.ones(len(p), bool); keep[hit] = False; polys[c] = [*P[c][keep], *left, *new[c]]
    print('junctions', len(J), dict(how)); return use
