"""Heights for the whole road and rail network, solved together so that ways which share a point share its height.

OSM's `layer` only says what passes over what, so it orders crossings and never sets a height. Every way is sampled into one graph, then:
viaducts rise from where they meet the ground, anything crossing overhead is lifted clear of what is below, and each lift runs out along
the ways joined to it at a drivable grade. An overpass whose approaches are not tagged as bridges therefore gets ramps instead of a dip."""
import heapq
import json
import re
from collections import Counter, defaultdict
import geopandas as gpd
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from roads import bores
from common import *
from roads.kerbs import JOIN, Kerbs

BOX = 'Kallang-Paya Lebar Expressway', 'Kallang–Paya Lebar Expressway', 'Marina Coastal Expressway'      # tunnels built as one box for both directions

RC = {'motorway': ('express', 14), 'trunk': ('express', 11), 'motorway_link': ('express', 7), 'trunk_link': ('express', 7),
      'primary': ('major', 10.5), 'secondary': ('major', 9), 'primary_link': ('major', 6.5), 'secondary_link': ('major', 6), 'tertiary': ('minor', 8), 'tertiary_link': ('minor', 6),
      'residential': ('minor', 6.5), 'unclassified': ('minor', 6.5), 'living_street': ('minor', 5.5), 'busway': ('minor', 7), 'raceway': ('major', 12), 'road': ('minor', 6),
      'service': ('service', 4.2), 'track': ('path', 3), 'pedestrian': ('path', 5), 'footway': ('path', 2), 'path': ('path', 1.6), 'cycleway': ('path', 2.6), 'steps': ('path', 2.2), 'bridleway': ('path', 2)}
RAILS = ('rail', 'light_rail', 'subway', 'monorail', 'narrow_gauge')
RANK = dict(path=0, service=1, minor=2, major=3, express=4, rail=5)
GRADE = dict(service=.12, minor=.09, major=.07, express=.06, rail=.035)
CLEAR = 7.                          # and how low one may come over a rise in the ground, where smoothing would lay it closer: trains and platforms have streets and halls beneath them
RISE = dict(rail=9.)                 # usual height of a viaduct; roads take 6.5
SURFACE = .24                        # top of the ground's road layers, see layer() in src/engine/shaders.ts
STEP = 12.
BEND = dict(service=.012, minor=.006, major=.0035, express=.0014)      # sharpest change of slope a metre, so that nobody is thrown about at the usual speed
DOWN = 6.9                       # how deep a road lies for each layer it is below ground: clear height and roof
isbridge = lambda t: t.get('bridge', 'no') != 'no'


def layer(t):
    try: return float(t.get('layer', 0))
    except ValueError: return 0.


def width(t, c, w):
    try:
        n = float(t['lanes'])
        if Kerbs.oneway(t) and (c == 'major' or t.get('highway', '').endswith('_link')): w = min(w, n * 3.5 + 1)        # a class is no wider than its lanes, or a one-lane slip spills past its kerbs
        w = max(w, n * 3.4 + .6) if c not in ('path', 'rail') else w
    except (KeyError, ValueError): pass
    try: w = float(t['width']) if 1 < float(t['width']) < 60 and c != 'rail' else w
    except (KeyError, ValueError): pass
    return w


def kind(t):
    """Class and width of a way, or None if it is neither road, path nor rail."""
    if t.get('highway') in RC: c, w = RC[t['highway']]; return c, width(t, c, w)
    if t.get('railway') in RAILS: return 'rail', 2. if t['railway'] == 'monorail' else 5.


def hidden(t):
    """Out of sight below ground. A road through a building or under a cover is still at street level, and so is one in a cutting: leaving either out breaks the road."""
    if t.get('indoor') == 'yes' or t.get('location') == 'underground': return True
    if t.get('tunnel', 'no') not in ('no', 'building_passage', 'covered'): return True
    k = kind(t); small = k is None or k[0] in ('path', 'service')
    return layer(t) < 0 and (small or t.get('tunnel', 'no') != 'no')


def tunnel(t):
    """A public road below ground, which is built with its floor, walls and roof."""
    k = kind(t); return k is not None and k[0] in ('minor', 'major', 'express') and hidden(t) and t.get('indoor') != 'yes'


def length(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]


def spikes(L, tags, nodes):
    """Takes out points where a road shoots past its junction and doubles back, a slip in the mapping."""
    g = L.geometry.values.copy(); used = Counter(n for w in nodes for n in w); out = 0
    for i, t in enumerate(tags):
        if not (k := kind(t)) or k[0] not in ('express', 'major', 'minor'): continue
        p = shapely.get_coordinates(g[i])
        if len(p) < 3 or len(p) != len(nodes[i]): continue
        v = np.diff(p, axis=0); l = np.hypot(*v.T); turn = (v[:-1] * v[1:]).sum(1) / np.maximum(l[:-1] * l[1:], 1e-6); bad = [q + 1 for q in np.flatnonzero((turn < -.85) & (np.minimum(l[:-1], l[1:]) < 20)) if used[nodes[i][q + 1]] == 1]
        if bad and len(p) - len(bad) > 1: g[i] = shapely.LineString(np.delete(p, bad, 0)); nodes[i] = [n for q, n in enumerate(nodes[i]) if q not in bad]; out += len(bad)
    L[L.geometry.name] = g; print('spikes taken out of roads', out)


class Network:
    """ways[i] = (d, xy, z, h) along OSM line i: distance, position, surface height, and height above the ground's own road surface."""
    def __init__(s, L, tags, nodes, T, B):
        s.tags, s.T, s.nodes, s.bores = tags, T, nodes, B; s.geo = L.geometry.values; s.xy = [shapely.get_coordinates(g) for g in s.geo]
        s.use = [i for i, t in enumerate(tags) if (k := kind(t)) and (k[0] != 'path' and not hidden(t) or tunnel(t)) and len(s.xy[i]) == len(nodes[i]) and s.geo[i].length > .5]
        s.use = [i for i in s.use if i in B.beside] + [i for i in s.use if i not in B.beside]      # a slip road shares samples with the main road, whose own data win
        s.under = {i for i in s.use if hidden(tags[i])}; s.cls = {i: kind(tags[i])[0] for i in s.use}; s.half = {i: kind(tags[i])[1] / 2 for i in s.use}
        s.links = {}; s.long = {i: length(s.xy[i]) for i in s.use}; s.lifted(); s.K = Kerbs(s); s.crossings(); s.sample(); s.solve(); s.K.share()

    def lifted(s):
        t = s.tags; s.up = {i for i in s.use if isbridge(t[i]) or layer(t[i]) > 0 and s.cls[i] not in ('service', 'rail') and t[i].get('tunnel', 'no') == 'no'}; s.lay = {i: layer(t[i]) if 'layer' in t[i] else float(i in s.up) for i in s.use}
        ends = {c: {n for i in s.up if (s.cls[i] == 'rail') == c for n in (s.nodes[i][0], s.nodes[i][-1])} for c in (True, False)}
        for i in s.use:                                                 # a short untagged stretch between two bridges is part of the bridge
            if i not in s.up and s.geo[i].length < 80 and s.nodes[i][0] in ends[s.cls[i] == 'rail'] and s.nodes[i][-1] in ends[s.cls[i] == 'rail']: s.up.add(i); s.lay[i] = max(s.lay[i], 1)
        # a road mapped a layer down, but not as a tunnel, runs in an open underpass where a road it does not meet lies across it. The one above stays level, on a deck
        s.dip, s.flat = {}, set(); road = [i for i in s.use if s.cls[i] in ('service', 'minor', 'major', 'express')]; tr = shapely.STRtree(s.geo[road])
        for i in road:
            if layer(t[i]) >= 0 or RANK[s.cls[i]] < 2 or hidden(t[i]): continue
            for j in (road[k] for k in tr.query(s.geo[i], predicate='crosses')):
                if s.lay[j] <= s.lay[i] or hidden(t[j]) or set(s.nodes[i]) & set(s.nodes[j]): continue
                s.dip.setdefault(i, []).append((j, [float(shapely.line_locate_point(s.geo[i], shapely.Point(x))) for x in shapely.get_coordinates(shapely.intersection(s.geo[i], s.geo[j]))]))
                if j not in s.up and s.geo[j].length < 200: s.up.add(j); s.flat.add(j); s.lay[j] = max(s.lay[j], 0)
        rail = [i for i in s.use if s.cls[i] == 'rail' and i not in s.up]; at = defaultdict(list)
        for i in rail:
            for n in s.nodes[i]: at[n].append(i)
        over = [i for i in s.up if s.cls[i] != 'rail']; roads = shapely.STRtree(s.geo[over])
        low = {n for i, t_ in enumerate(t) if t_.get('railway') in RAILS and hidden(t_) for n in s.nodes[i]}; seen = set()
        for i in rail:                                                  # and so are stations left untagged on a viaduct
            if i in seen: continue
            comp, q = {i}, [i]
            while q:
                for n in s.nodes[q.pop()]:
                    for j in at[n]:
                        if j not in comp: comp.add(j); q.append(j)
            seen |= comp; ns = {n for j in comp for n in s.nodes[j]}; b = shapely.total_bounds(s.geo[list(comp)])
            if len(ns & ends[True]) > 1 and not ns & low and np.hypot(b[2] - b[0], b[3] - b[1]) < (1000 if any(layer(t[j]) > 0 for j in comp) else 300):
                if any(layer(t[over[k]]) > layer(t[j]) for j in comp for k in roads.query(s.geo[j], predicate='crosses')): continue      # a road bridge crosses above, so the track is down below
                for j in comp: s.lay[j] = max(s.lay[j], 1)
                s.up |= comp

    def crossings(s):
        """(upper way, distance, lower way, distance, reach) wherever one way passes over another without meeting it."""
        up = sorted(s.up); use = np.array(s.use); tr = shapely.STRtree(s.geo[use]); s.cross = []; a, b = tr.query(s.geo[up], predicate='intersects')
        for i, j in zip(np.array(up)[a], use[b]):
            i, j = int(i), int(j)
            if i == j or j in s.up and (s.lay[i], s.cls[i] == 'rail', i) < (s.lay[j], s.cls[j] == 'rail', j): continue
            shared = np.array([s.xy[i][k] for k, n in enumerate(s.nodes[i]) if n in set(s.nodes[j])]).reshape(-1, 2)
            for x in shapely.get_coordinates(shapely.intersection(s.geo[i], s.geo[j])):
                if (s.cls[i] == 'rail') == (s.cls[j] == 'rail') and len(shared) and np.hypot(*(shared - x).T).min() < 4: continue
                u, v = [float(shapely.line_locate_point(s.geo[k], shapely.Point(x))) for k in (i, j)]; di, dj = s.heading(i, u), s.heading(j, v)
                sin = max(abs(di[0] * dj[1] - di[1] * dj[0]), .2); s.cross.append((i, u, j, v, min((s.half[j] + s.half[i] * abs(di @ dj)) / sin + 1, 45)))

    def heading(s, i, u):
        a, b = [shapely.get_coordinates(shapely.line_interpolate_point(s.geo[i], v))[0] for v in (max(u - 1, 0), min(u + 1, s.geo[i].length))]; return (b - a) / max(np.hypot(*(b - a)), 1e-6)

    def sample(s):
        cut = defaultdict(list)
        for i, u, j, v, r in s.cross: cut[i] += [u - r, u, u + r]; cut[j] += [v]
        ids, s.idx, s.d, P, own = {}, {}, {}, [], []
        A, B, D, Gr = [], [], [], []
        for i in sorted(s.use, key=lambda i: i in s.bores.beside):
            p = s.xy[i]; d = length(p); n = s.nodes[i]; rail = s.cls[i] == 'rail'; e = np.r_[np.arange(STEP, d[-1], STEP), [min(max(c, 0), d[-1]) for c in cut[i]]]
            e = np.unique(np.round(e, 2)); e = e[np.abs(e[:, None] - d[None]).min(1) > 1.5] if len(e) else e
            if len(e): e = e[np.r_[True, np.diff(e) > 1.5]]
            v = np.r_[d, e]; o = np.argsort(v, kind='stable'); k = np.empty(len(v), int); same = s.level(i, v)
            for q in range(len(v)):
                if q in same: j, u = same[q]; k[q] = s.idx[j][np.abs(s.d[j] - u).argmin()]; continue
                key = (n[q], rail) if q < len(d) else (i, q, 0)           # a few viaducts wrongly share a point with the road below, so rail and road never join
                if key not in ids: ids[key] = len(P); P.append((np.interp(v[q], d, p[:, 0]), np.interp(v[q], d, p[:, 1]))); own.append(i)
                k[q] = ids[key]
            s.idx[i], s.d[i] = k[o], v[o]; A.append(k[o][:-1]); B.append(k[o][1:]); D.append(np.maximum(np.diff(v[o]), .05)); Gr.append(np.full(len(v) - 1, GRADE[s.cls[i]]))
        s.P = np.array(P); s.rise = np.zeros(len(P), bool)
        for i in s.bores.rise & set(s.idx): q = s.level(i, s.d[i]); s.rise[[k for e, k in enumerate(s.idx[i]) if e not in q]] = True
        s.node = {n: k for n, k in ids.items() if len(n) == 2}; s.A, s.B, s.D, s.Gr = [np.concatenate(v) for v in (A, B, D, Gr)]
        s.G = s.T(s.P[:, 0], s.P[:, 1]) + SURFACE; s.adj = defaultdict(list)
        for a, b, d, g in zip(s.A.tolist(), s.B.tolist(), s.D.tolist(), s.Gr.tolist()): s.adj[a].append((b, d, g)); s.adj[b].append((a, d, g))

    def level(s, i, v):
        """Where a slip road still lies beside the main one: {number of the distance in v: (main way, distance along it)}."""
        if i not in s.bores.beside: return {}
        leaving, ln, own = s.bores.beside[i]; end = s.long[i][-1]; u = v if leaving else end - v; out = {}; ways = [j for j, _ in own if j in s.long]
        for q in np.flatnonzero((u <= ln) & (u < end - .01)):                   # its far end belongs to the road it leads on to
            x = shapely.Point(np.interp(v[q], s.long[i], s.xy[i][:, 0]), np.interp(v[q], s.long[i], s.xy[i][:, 1])); j = min(ways, key=lambda j: shapely.distance(s.geo[j], x)); out[int(q)] = j, float(shapely.line_locate_point(s.geo[j], x))
        return out

    def spread(s, Z, src):
        """Raise neighbours so that nothing falls away faster than its grade. Height above ground always shrinks, so a ramp ends even on a hillside."""
        pq = [(-Z[k], k) for k in src]; heapq.heapify(pq); G = s.G
        while pq:
            z, a = heapq.heappop(pq)
            if -z < Z[a] - 1e-6: continue
            for b, d, g in s.adj[a]:
                v = -z - g * d - max(G[a] - G[b], 0) * (.6 if s.isup[b] else 1)
                if v > Z[b] + .01 and v > G[b] + .02: Z[b] = v; heapq.heappush(pq, (-v, b))
        return Z

    def solve(s):
        s.sink(); n = len(s.P); deck = np.zeros(n, bool); ground = np.zeros(n, bool); G = s.G; s.isup = deck
        rise = np.full(n, 6.5)
        for i in s.use: (deck if i in s.up else ground)[s.idx[i]] = True
        for i in s.up:
            if s.cls[i] == 'rail': rise[s.idx[i]] = RISE['rail']
        for i in s.flat: rise[s.idx[i]] = 0
        for i, t in enumerate(s.tags):                                  # a tunnel mouth is at ground level too
            if hidden(t) and i not in s.under and kind(t) and kind(t)[0] != 'path' and layer(t) <= 0 and t.get('tunnel') != 'building_passage':
                for k in s.nodes[i]:
                    if (k, kind(t)[0] == 'rail') in s.node: ground[s.node[k, kind(t)[0] == 'rail']] = True
        # climb from the ground along the viaduct; a short span over a canal stays flat
        H = np.full(n, np.inf); run = np.full(n, np.inf); pq = [(0., 0., int(k)) for k in np.nonzero(deck & ground)[0]]
        for _, _, k in pq: H[k] = run[k] = 0
        while pq:
            h, r, a = heapq.heappop(pq)
            if h > H[a]: continue
            for b, d, g in s.adj[a]:
                if deck[b] and h + g * d < H[b] - 1e-9: H[b] = h + g * d; run[b] = r + d; heapq.heappush(pq, (H[b], run[b], b))
        comp = np.full(n, -1); far = []
        for k in np.nonzero(deck)[0]:
            if comp[k] >= 0: continue
            comp[k] = len(far); q = [int(k)]; m = 0.
            while q:
                a = q.pop(); m = max(m, run[a])
                for b, _, _ in s.adj[a]:
                    if deck[b] and comp[b] < 0: comp[b] = comp[k]; q.append(b)
            far.append(m)
        tall = np.where(deck, np.clip((np.array(far + [0.])[comp] - 30) / 70, 0, 1), 0) * rise; H = np.minimum(H, tall)
        Z = np.where(deck, G + H, G); need = np.full(n, -np.inf); track = np.zeros(n, bool)
        for i in s.up:
            if s.cls[i] == 'rail': track[s.idx[i]] = True
        least = np.where(track & deck, G + np.minimum(np.minimum(H, CLEAR), run * .04), G)
        small = np.zeros(n, bool)
        for i in s.use: small[s.idx[i]] = s.cls[i] == 'service'
        side = s.beside(deck)[:2]
        for turn in range(5):
            for _ in range(4):                                          # stacked crossings settle from the bottom up
                hit = []
                for i, u, j, v, r in s.cross:
                    dj = s.d[j]; z = Z[s.idx[j]][np.abs(dj - v) <= max(r, STEP)]; z = z.max() if len(z) else np.interp(v, dj, Z[s.idx[j]])
                    z += 6.2 if s.cls[j] == 'rail' else 5. if s.cls[j] == 'service' else 5.7
                    k = s.idx[i][np.abs(s.d[i] - u) <= r + .1]
                    if not len(k): k = s.idx[i][[np.abs(s.d[i] - u).argmin()]]
                    need[k] = np.maximum(need[k], z); low = k[Z[k] < z - .01]; Z[low] = z; hit += low.tolist()
                a, b = s.over; z = Z[b] + 5.7; low = Z[a] < z - .01; np.maximum.at(need, a, z); np.maximum.at(Z, a[low], z[low]); hit += a[low].tolist()
                Z = s.spread(Z, set(hit) if turn or _ else np.nonzero(deck)[0].tolist())
                if not hit: break
            if turn == 4: break
            if turn > 1:                                                # by now it is known which roads climb: those that run into them, tagged as bridges or not, climb along
                up = Z > G + .3; a, b, c, d = s.beside(up | np.isin(np.arange(n), [q for k in np.nonzero(up)[0].tolist() for q, _, _ in s.adj[k]]), up); side = a, b
                for _ in range(3):
                    hi, lo = np.where(Z[c] > Z[d], c, d), np.where(Z[c] > Z[d], d, c); k = Z[hi] - Z[lo] > .05; k &= (Z[hi] - Z[lo] < 1.5) | s.linked(hi, lo, k); np.maximum.at(Z, lo[k], Z[hi[k]].copy()); Z = s.spread(Z, set(lo[k].tolist()))
            free = deck | (Z > G + .02); free &= ~(ground & deck & (Z <= G + .02))
            a, b = side; high = Z > G + .5; k = (deck[a] != deck[b]) | (high[a] != high[b]) & (small[a] | small[b]); k &= ~s.linked(a, b, k, 300.); side = a[~k], b[~k]      # a ramp is not drawn down to a road beneath it that it never joins
            Z = s.smooth(Z, free, np.maximum(least, need), side, 25)
        Z = s.curve(Z, side)
        s.Z = Z; s.free = free; s.need = need
        s.ways = {i: (s.d[i], s.P[s.idx[i]], Z[s.idx[i]], Z[s.idx[i]] - G[s.idx[i]]) for i in s.use}; s.deep = {i: s.drop[s.idx[i]] for i in s.use}
        for i in s.bores.beside:                                            # exactly level with it, not only at the nearest sample
            if i not in s.ways: continue
            d, xy, z, _ = s.ways[i]; xy[:] = np.c_[np.interp(d, s.long[i], s.xy[i][:, 0]), np.interp(d, s.long[i], s.xy[i][:, 1])]      # but where it lies itself
            for q, (j, u) in s.level(i, d).items(): z[q] = np.interp(u, s.ways[j][0], s.ways[j][2])

    def sink(s, grade=.08):
        """Lower the ground itself under tunnels and roads in cuttings, and along the ways that lead down to them. The rest of the solver then
        measures from there, so a road that crosses a cutting stays level instead of climbing over it."""
        n = len(s.P); aim = np.zeros(n); inside, sure = np.zeros((2, n), bool); dirs = defaultdict(list); deck = {int(q) for i in s.up for q in s.idx[i]}
        for i in s.use:
            if s.cls[i] == 'rail' or i in s.up: continue
            k = s.idx[i]
            if i in s.under: aim[k] = np.maximum(aim[k], DOWN * min(max(1, -s.lay[i]), 3)); inside[k] = True
            elif s.cls[i] in ('express', 'major') and s.K.sunk[i].any():
                u, *_ = s.K.sides[i]; v = np.convolve(np.pad(s.K.sunk[i].astype(float), 4, mode='edge'), np.ones(9) / 9, 'valid') > .6; e = np.flatnonzero(np.diff(np.r_[0, v.astype(int), 0])).reshape(-1, 2)
                for (_, x), (y, _) in zip(e[:-1], e[1:]):
                    if u[y] - u[x - 1] < 45: v[x:y] = True             # kerbs missing for a moment
                aim[k] = np.maximum(aim[k], np.where(np.interp(s.d[i], u, v) > .5, 5.9, 0))
            for j, at in s.dip.get(i, ()):
                for u in at: v = k[np.abs(s.d[i] - u) < s.half[j] + 6]; v = v if len(v) else k[[np.abs(s.d[i] - u).argmin()]]; aim[v] = 6.; sure[v] = True
            w = np.gradient(s.P[k], axis=0); w /= np.maximum(np.hypot(*w.T), 1e-6)[:, None]
            for a, v in zip(k.tolist(), w): dirs[a].append(v)
        def straight(k):
            v = dirs.get(k, []); return all(abs(float(v[0] @ b)) > .87 for b in v)
        for k in np.nonzero(aim)[0]:
            if not inside[k] and (int(k) in deck or not straight(k)): aim[k] = 0
        # a road on top of a tunnel sees the kerbs of the tunnel. Only what leads into one, or an open underpass of some length, is really sunk
        near = np.zeros(n, bool); k = np.nonzero(aim)[0]; near[k[shapely.STRtree(s.geo[sorted(s.under)]).query(shapely.points(s.P[k]), predicate='dwithin', distance=14)[0]]] = True; seen = np.zeros(n, bool)
        for k in np.nonzero((aim > 0) & ~inside)[0]:
            if seen[k]: continue
            seen[k] = True; group, long, leads = [int(k)], 0., False
            for a in group:
                for b, d, _ in s.adj[a]:
                    if inside[b]: leads = True
                    elif aim[b] > 0: long += d / 2; (seen[b] or (group.append(b), seen.__setitem__(b, True)))
            if not leads and not sure[group].any() and (long < 45 or near[group].mean() > .3): aim[group] = 0
        own = np.zeros(n, int)
        for i in s.use: own[s.idx[i]] = RANK[s.cls[i]] if i not in s.up else -1
        cross = list(zip(*s.over_tunnels()))
        for i in sorted({i for i, _ in s.onto}):                                             # such a ramp stays up until it is clear of the main road: it goes down from there, not before
            k = s.idx[i] if aim[s.idx[i][0]] == 0 else s.idx[i][::-1]; u = np.r_[0, np.cumsum(np.hypot(*np.diff(s.P[k], axis=0).T))]; low = np.flatnonzero(aim[k] > 0)
            over = u[[n for n, x in enumerate(k) if (i, int(x)) in s.onto]]
            if aim[k[0]] == 0 and len(low) and over.max() < u[-1] / 2 and over.max() > u[low[0]] - 40: at = max(u[low[0]], over.max()); aim[k] = np.minimum(aim[k], np.maximum(u - at, 0) * grade); print('stays up over the main road', i, 'for', round(float(at)), 'm')
        s.links = {}; twins = s.twins(); most = aim + DOWN; k = [t for t, o in cross if (t, o) in s.equal and own[t] == RANK['express']]; most[k] = aim[k] + 2 * DOWN      # where two expressway tunnels really cross, the upper one may be deep itself
        climb = np.where(inside, .055, grade); climb[k] = grade
        for i in {i for i in s.under if s.tags[i]['highway'].endswith('_link') and np.isin(s.idx[i], k).any()}: climb[s.idx[i]] = grade      # and a ramp comes up from under it as quickly as in the open
        for turn in range(3):
            # the way down: outwards along the same line of road until it would drag a side road with it
            far = {int(k): float(aim[k]) for k in np.nonzero(aim)[0]}; pq = [(-v, k) for k, v in far.items()]; heapq.heapify(pq)
            while pq:
                h, a = heapq.heappop(pq)
                if -h < far.get(a, 0) - 1e-6 or not inside[a] and not straight(a): continue
                for b, d, _ in s.adj[a]:
                    v = -h - climb[b] * d
                    if v > .05 and b not in deck and own[b] >= 2 and own[b] < 5 and v > far.get(b, 0) + .01: far[b] = v; heapq.heappush(pq, (-v, b))
            D = np.zeros(n); D[list(far)] = list(far.values())
            # no deeper than the road can get down to from where it is still on the ground
            low = set(np.nonzero(D > 0)[0].tolist()); cap = np.where(D > 0, np.inf, 0); pq = [(0., int(k)) for k in {b for a in low for b, _, _ in s.adj[a]} - low]
            while pq:
                v, a = heapq.heappop(pq)
                if v > cap[a] + 1e-9: continue
                for b, d, _ in s.adj[a]:
                    if b in low and v + grade * d < cap[b] - 1e-9: cap[b] = v + grade * d; heapq.heappush(pq, (cap[b], b))
            D = np.minimum(D, cap); Z = s.G - D
            # roads side by side in one cutting lie level, and whatever that lowers climbs out at the same grade as the rest
            a, b = s.beside(D > .02)[:2]; k = (D[a] > .02) | (D[b] > .02); a, b = a[k], b[k]; k = inside[a] | inside[b]; k[k] = ~s.linked(a[k], b[k], np.ones(int(k.sum()), bool), JOIN)
            side = a[~k], b[~k]                                        # but a tunnel that merely passes underneath is no neighbour
            ta, tb = twins; k = (D[ta] > .02) & (D[tb] > .02); pair = np.r_[np.zeros(len(side[0]), bool), np.ones(k.sum(), bool)]; side = np.r_[side[0], ta[k]], np.r_[side[1], tb[k]]
            for _ in range(6):
                a, b = side; lo = np.minimum(Z[a], Z[b]); k = (pair | (np.abs(Z[a] - Z[b]) < 6.5)) & np.array([x not in deck and y not in deck for x, y in zip(a.tolist(), b.tolist())], bool); before = Z.copy(); np.minimum.at(Z, a[k], lo[k]); np.minimum.at(Z, b[k], lo[k])
                pq = [(float(Z[k]), int(k)) for k in np.nonzero(Z < before - .01)[0]]; heapq.heapify(pq)
                while pq:
                    z, a = heapq.heappop(pq)
                    if z > Z[a] + 1e-9: continue
                    for b, d, _ in s.adj[a]:
                        if b not in deck and own[b] >= 1 and own[b] < 5 and z + grade * d < Z[b] - .01: Z[b] = z + grade * d; heapq.heappush(pq, (float(Z[b]), b))
                D = np.maximum(s.G - Z, 0)
            # a tunnel under a road that is itself on its way down has to lie deeper
            more = 0
            for t, o in cross:
                if (t, o) in s.equal and Z[t] >= Z[o]: continue
                room = 5.8 if (t, o) in s.equal else 6.6
                if D[o] > .5 and Z[t] > Z[o] - room: v = min(float(s.G[t] - Z[o] + room + .1), most[t]); more += v > aim[t] + .3; aim[t] = max(aim[t], v)
            print('sunk, turn', turn, 'tunnel samples to deepen', more)
            if not more: break
        mask = D > .02
        if mask.any():
            a, b = side; k = mask[a] & mask[b]; side = a[k], b[k]; s.links = {}
            top = np.where(D > 1, s.G - D + .3, s.G - .4 * D); Z = -s.smooth(-Z, mask, -top, side, 60)
        s.drop = np.maximum(s.G - Z, 0) * mask; s.G = s.G - s.drop; s.hid = inside

    def over_tunnels(s, apart=70.):
        """Pairs (sample of a tunnel, sample of an open road or a higher tunnel over it) for roads that are not joined to that tunnel nearby."""
        tun = np.array(sorted(s.under)); tree = shapely.STRtree(s.geo[tun]); A, B = [], []; s.equal = set(); s.onto = set()
        line = lambda i: np.c_[np.interp(s.d[i], s.long[i], s.xy[i][:, 0]), np.interp(s.d[i], s.long[i], s.xy[i][:, 1])]      # its own, also where a slip road shares the main road's samples
        ends = lambda i: {s.nodes[i][0], s.nodes[i][-1]}; at = defaultdict(set); [at[n].update(ends(i)) for i in s.use for n in ends(i)]; near = lambda i: set().union(*(at[n] for n in ends(i)))
        for i in s.use:
            if s.cls[i] == 'rail' or i in s.up: continue
            k = s.idx[i]; P = line(i); g = shapely.points(P); a, b = tree.query(g, predicate='dwithin', distance=s.half[i] + 12)
            for t in np.unique(b):
                w = int(tun[t])
                if i == w or i in s.under and s.lay[i] < s.lay[w]: continue
                dug = i in s.under; slip = s.tags[i].get('highway') == 'motorway_link'
                up_and_over = s.cls[w] == 'express' and dug and i in s.bores.rise
                if s.cls[w] == 'express' and not dug and slip:                 # an open ramp that comes in over the main road it runs down to
                    e = a[b == t]; e = e[shapely.distance(g[e], s.geo[w]) < s.half[i] + s.half[w] + 1]
                    if len(e) and not s.linked(k[e], s.idx[w][np.hypot(*(P[e][:, None] - line(w)[None]).transpose(2, 0, 1)).argmin(1)], np.ones(len(e), bool), 200.).all(): s.onto |= {(i, int(x)) for x in k[e]}
                if near(i) & ends(w) and not up_and_over and not shapely.crosses(s.geo[i], s.geo[w]): continue      # two arms of a fork, or the piece after one of them
                j = s.idx[w]; e = a[b == t]; e = e[shapely.distance(g[e], s.geo[w]) < (s.half[i] + s.half[w] + 1 if up_and_over else s.half[i] + 4)]
                if not len(e): continue
                if i in s.under and s.lay[i] == s.lay[w]:                       # mapped as equally deep: only where they really cross, and the lower one gives way
                    c = shapely.intersection(s.geo[i], s.geo[w]); c = e[shapely.distance(g[e], c) < 25] if not c.is_empty else e[:0]
                    e = np.union1d(c, e).astype(int) if up_and_over else c      # a ramp over its own main road: as soon as one is above the other
                    if not len(e) or ends(i) & ends(w): continue               # nor do arms of one fork that weave past each other
                    s.equal |= {(int(p), int(q)) for p in j for q in k[e]}
                x = k[e]; y = j[np.hypot(*(P[e][:, None] - line(w)[None]).transpose(2, 0, 1)).argmin(1)]; ok = ~s.linked(x, y, np.ones(len(x), bool), apart); A += y[ok].tolist(); B += x[ok].tolist()
        return A, B

    def linked(s, a, b, some, reach=150.):
        """Whether each pair of samples is joined by road within `reach` metres: then one surface runs into the other, and they are not one above the other by design."""
        out = np.zeros(len(a), bool)
        for k in np.nonzero(some)[0]:
            if (key := (int(a[k]), int(b[k]), reach)) not in s.links:
                far = {key[0]: 0.}; pq = [(0., key[0])]; s.links[key] = False
                while pq:
                    u, x = heapq.heappop(pq)
                    if x == key[1]: s.links[key] = True; break
                    for y, d, _ in s.adj[x]:
                        if u + d < min(far.get(y, 1e9), reach): far[y] = u + d; heapq.heappush(pq, (u + d, y))
            out[k] = s.links[key]
        return out

    def beside(s, deck, touch=None):
        """Pairs of samples on different ways whose surfaces overlap side by side, such as a slip road joining or twin tracks. With `touch`, also those pairs of
        which one is in it and the middle of the other lies well inside its road."""
        own = np.full(len(s.P), -1); dr = np.zeros((len(s.P), 2)); hf = np.zeros(len(s.P)); off = np.zeros(len(s.P))       # half widths, and how far the middle lies to the left of the line
        for i in s.use:
            k = s.idx[i]; own[k] = i; dr[k] = np.gradient(s.P[k], axis=0); hf[k] = s.half[i]; off[k] = 0
            if i in s.K.sides: off[k], hf[k] = s.K.lane(i, s.d[i])
        dr /= np.maximum(np.hypot(*dr.T), 1e-6)[:, None]; near = np.nonzero(deck)[0] if touch is None else np.unique(np.concatenate(cKDTree(s.P).query_ball_point(s.P[deck], 16))); p = cKDTree(s.P[near]).query_pairs(16, output_type='ndarray'); a, b = near[p].T
        v = s.P[b] - s.P[a]; turn = (dr[a] * dr[b]).sum(1); across = np.abs(v[:, 0] * -dr[a, 1] + v[:, 1] * dr[a, 0] + off[b] * turn - off[a]); along = np.abs((v * dr[a]).sum(1))
        k = (own[a] != own[b]) & (s.rise[a] == s.rise[b]) & (np.abs((dr[a] * dr[b]).sum(1)) > .92) & (across < hf[a] + hf[b] + .5) & (along < 8); a, b = a[k], b[k]
        rail, lay = np.array([s.cls[i] == 'rail' for i in own]), np.array([s.lay[i] for i in own]); same = rail[a] == rail[b]; top = (lay[a] > lay[b]) | (lay[a] == lay[b]) & rail[a]; 
        if touch is None: s.over = np.where(top, a, b)[~same], np.where(top, b, a)[~same]      # one deck above another, as the railway over Tuas Viaduct
        if touch is None: return a[same], b[same]
        v = s.P[b] - s.P[a]; turn = (dr[a] * dr[b]).sum(1); across = np.minimum(np.abs(v[:, 0] * -dr[a, 1] + v[:, 1] * dr[a, 0] + off[b] * turn - off[a]), np.abs(-v[:, 0] * -dr[b, 1] - v[:, 1] * dr[b, 0] + off[a] * turn - off[b])); k = same & (touch[a] | touch[b]) & (across < hf[a] + hf[b] - .3); return a[same], b[same], a[k], b[k]

    def twins(s, apart=32.):
        """Pairs of samples on the two directions of an expressway that run side by side in one box, so they lie level."""
        main = [i for i in s.use if s.tags[i].get('highway') == 'motorway' and s.tags[i].get('name') in BOX and i not in s.up]; own = np.full(len(s.P), -1); dr = np.zeros((len(s.P), 2))
        for i in main: k = s.idx[i]; own[k] = i; dr[k] = np.gradient(s.P[k], axis=0)
        dr /= np.maximum(np.hypot(*dr.T), 1e-6)[:, None]; at = np.flatnonzero(own >= 0); a, b = at[cKDTree(s.P[at]).query_pairs(apart, output_type='ndarray')].T; v = s.P[b] - s.P[a]
        name = np.array([s.tags[i].get('name', '') if i >= 0 else '' for i in own]); k = ((dr[a] * dr[b]).sum(1) < -.95) & (np.abs((v * dr[a]).sum(1)) < 6) & (name[a] == name[b]); return a[k], b[k]

    def smooth(s, Z, free, floor, side, turns):
        a, b = side; n = len(Z)
        for _ in range(turns):
            k = np.abs(Z[a] - Z[b]) < 2.5; i = np.r_[s.A, s.B, a[k], b[k]]; j = np.r_[s.B, s.A, b[k], a[k]]; w = np.r_[1 / np.maximum(s.D, 2), 1 / np.maximum(s.D, 2), np.full(2 * k.sum(), .3)]
            m = coo_matrix((w, (i, j)), (n, n)).tocsr(); t = np.asarray(m.sum(1)).ravel(); Z = np.where(free & (t > 0), np.maximum(.4 * Z + .6 * (m @ Z) / np.maximum(t, 1e-9), floor), Z)
        return Z

    def curve(s, Z, side):
        """Round off the foot and the top of every ramp, as roads are built. It only ever raises: the road lifts a little before the ramp starts."""
        A, B, C, E, F, K = [], [], [], [], [], []; ends = defaultdict(list)
        for i in s.use:
            if s.cls[i] == 'rail': continue
            k, d, c = s.idx[i], s.d[i], BEND[s.cls[i]] if s.cls[i] in BEND else BEND['service']; g = np.diff(d); A.append(k[:-2]); B.append(k[1:-1]); C.append(k[2:]); E.append(g[:-1]); F.append(g[1:]); K.append(np.full(max(len(k) - 2, 0), c))
            if len(k) > 1: ends[k[0]].append((k[1], g[0], c)); ends[k[-1]].append((k[-2], g[-1], c))
        for k, v in ends.items():                                       # and from one way on to the next, where it runs straight on
            for p in range(len(v)):
                for q in range(p):
                    (a, e, g), (c, f, h) = v[p], v[q]; x, y = s.P[a] - s.P[k], s.P[c] - s.P[k]
                    if x @ y < -.9 * np.hypot(*x) * np.hypot(*y): A.append([a]); B.append([k]); C.append([c]); E.append([e]); F.append([f]); K.append([max(g, h)])
        a, b, c = (np.concatenate(v).astype(int) for v in (A, B, C)); e, f = (np.maximum(np.concatenate(v).astype(float), .05) for v in (E, F)); k = np.concatenate(K).astype(float)
        near = Z > s.G + .02; x, y = side; p, q = np.r_[s.A, x], np.r_[s.B, y]
        for _ in range(14): m = near.copy(); m[p] |= near[q]; m[q] |= near[p]; near = m
        t = near[x] & near[y] & (s.drop[x] < .05) & (s.drop[y] < .05); x, y = x[t], y[t]
        w = near[b] & (s.drop[a] < .05) & (s.drop[b] < .05) & (s.drop[c] < .05); a, b, c, e, f, k = (v[w] for v in (a, b, c, e, f, k)); give = k * e * f / 2
        for tops in (False, True):                                      # the foot first: that never lifts a road above the straight line between its neighbours
            old = Z.copy()
            for _ in range(400):
                was = Z.copy(); m = (Z[a] * f + Z[c] * e) / (e + f); np.maximum.at(Z, b, m - give)
                if tops: up = was[b] - m - give; k = up > .002; [np.maximum.at(Z, q[k], np.minimum(was[q[k]] + up[k], was[b[k]])) for q in (a, c)]
                t = np.abs(was[x] - was[y]) < .8; z = np.maximum(Z[x], Z[y])[t]; np.maximum.at(Z, x[t], z); np.maximum.at(Z, y[t], z)
                if np.abs(Z - was).max() < .003: break
            lift = Z - old > .005; i, j = np.r_[s.A, x], np.r_[s.B, y]; k = lift[i] & lift[j]; group = connected_components(coo_matrix((np.ones(k.sum()), (i[k], j[k])), (len(Z),) * 2), False)[1]
            bend = lambda Z: np.abs(Z[b] - (Z[a] * f + Z[c] * e) / (e + f)) / give; was, now, most = np.zeros((3, len(Z))); np.maximum.at(most, group, Z - old)
            for q in (a, b, c): k = lift[q]; np.maximum.at(was, group[q[k]], bend(old)[k]); np.maximum.at(now, group[q[k]], bend(Z)[k])
            Z = np.where((most > 1.5)[group] | (now > np.maximum(was, 1) + .3)[group], old, Z)      # where a road jumps from one level to another, lifting it does not help
        return Z

    def raised(s, i, tol=.04):
        """Stretches (a, b) of way i that leave the ground."""
        d, _, _, h = s.ways[i]
        if i in s.up: return [(0., float(d[-1]))]
        return s.runs(d, np.where(s.deep[i] > .05, 0, h) > tol)

    def sunk(s, i):
        """Stretches (a, b) of way i below the ground."""
        d = s.ways[i][0]
        if i in s.up or s.cls[i] == 'rail': return []
        return [(0., float(d[-1]))] if i in s.under else s.runs(d, s.deep[i] > .05)

    @staticmethod
    def runs(d, on):
        k = np.nonzero(on[1:] | on[:-1])[0]; out = []
        for a in k:
            if out and out[-1][1] >= d[a] - 1e-6: out[-1][1] = float(d[a + 1])
            else: out.append([float(d[a]), float(d[a + 1])])
        return [tuple(o) for o in out]


def load(T):
    L, tags, nodes, B = bores.load(WORK); return Network(L, tags, nodes, T, B)


def check(N):
    """Faults that show as broken or clashing roads. validate.py keeps these at zero."""
    step = 0; thin = []
    for i, u, j, v, r in N.cross:
        (d, _, z, _), (e, _, y, _) = N.ways[i], N.ways[j]; thin.append(np.interp(u, d, z) - np.interp(v, e, y))
    under = sum(bool((w[3] < -.02).any()) for w in N.ways.values()); thin = np.array(thin); steep = [np.abs(np.diff(w[2]) / np.maximum(np.diff(w[0]), 2)).max() for i, w in N.ways.items() if i in N.up]
    return dict(crossings=len(thin), under_4m=int((thin < 4).sum()), below_ground=under, steeper_than_15pc=int((np.array(steep) > .15).sum()))


if __name__ == '__main__':
    N = load(Terrain()); print(check(N)); ext = [b - a for i in N.use if i not in N.up for a, b in N.raised(i)]
    print('elevated', len(N.up), 'ramps', len(ext), 'km', round(sum(ext) / 1e3, 1), 'highest', round(max(w[3].max() for w in N.ways.values()), 1))
