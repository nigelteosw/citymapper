"""Heights for the whole road and rail network, solved together so that ways which share a point share its height.

OSM's `layer` only says what passes over what, so it orders crossings and never sets a height. Every way is sampled into one graph, then:
viaducts rise from where they meet the ground, anything crossing overhead is lifted clear of what is below, and each lift runs out along
the ways joined to it at a drivable grade. An overpass whose approaches are not tagged as bridges therefore gets ramps instead of a dip."""
import heapq
import json
from collections import defaultdict
import geopandas as gpd
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
from common import *

RC = {'motorway': ('express', 14), 'trunk': ('express', 11), 'motorway_link': ('express', 7), 'trunk_link': ('express', 7),
      'primary': ('major', 10.5), 'secondary': ('major', 9), 'primary_link': ('major', 6.5), 'secondary_link': ('major', 6), 'tertiary': ('minor', 8), 'tertiary_link': ('minor', 6),
      'residential': ('minor', 6.5), 'unclassified': ('minor', 6.5), 'living_street': ('minor', 5.5), 'busway': ('minor', 7), 'raceway': ('major', 12), 'road': ('minor', 6),
      'service': ('service', 4.2), 'track': ('path', 3), 'pedestrian': ('path', 5), 'footway': ('path', 2), 'path': ('path', 1.6), 'cycleway': ('path', 2.6), 'steps': ('path', 2.2), 'bridleway': ('path', 2)}
RAILS = ('rail', 'light_rail', 'subway', 'monorail', 'narrow_gauge')
RANK = dict(path=0, service=1, minor=2, major=3, express=4, rail=5)
GRADE = dict(service=.12, minor=.09, major=.07, express=.06, rail=.035)
RISE = dict(rail=9.)                 # usual height of a viaduct; roads take 6.5
SURFACE = .24                        # top of the ground's road layers, see layer() in src/shaders.ts
STEP = 12.
isbridge = lambda t: t.get('bridge', 'no') != 'no'


def layer(t):
    try: return float(t.get('layer', 0))
    except ValueError: return 0.


def width(t, c, w):
    try: w = max(w, float(t['lanes']) * 3.4 + .6) if c not in ('path', 'rail') else w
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


def length(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]


class Network:
    """ways[i] = (d, xy, z, h) along OSM line i: distance, position, surface height, and height above the ground's own road surface."""
    def __init__(s, L, tags, nodes, T):
        s.tags, s.T, s.geo = tags, T, L.geometry.values; s.nodes = nodes; s.xy = [shapely.get_coordinates(g) for g in s.geo]
        s.use = [i for i, t in enumerate(tags) if (k := kind(t)) and k[0] != 'path' and not hidden(t) and len(s.xy[i]) == len(nodes[i]) and s.geo[i].length > .5]
        s.cls = {i: kind(tags[i])[0] for i in s.use}; s.half = {i: kind(tags[i])[1] / 2 for i in s.use}
        s.lifted(); s.crossings(); s.sample(); s.solve()

    def lifted(s):
        t = s.tags; s.up = {i for i in s.use if isbridge(t[i]) or layer(t[i]) > 0 and s.cls[i] not in ('service', 'rail') and t[i].get('tunnel', 'no') == 'no'}; s.lay = {i: layer(t[i]) if 'layer' in t[i] else float(i in s.up) for i in s.use}
        ends = {c: {n for i in s.up if (s.cls[i] == 'rail') == c for n in (s.nodes[i][0], s.nodes[i][-1])} for c in (True, False)}
        for i in s.use:                                                 # a short untagged stretch between two bridges is part of the bridge
            if i not in s.up and s.geo[i].length < 80 and s.nodes[i][0] in ends[s.cls[i] == 'rail'] and s.nodes[i][-1] in ends[s.cls[i] == 'rail']: s.up.add(i); s.lay[i] = max(s.lay[i], 1)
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
        for i in s.use:
            p = s.xy[i]; d = length(p); n = s.nodes[i]; rail = s.cls[i] == 'rail'; e = np.r_[np.arange(STEP, d[-1], STEP), [min(max(c, 0), d[-1]) for c in cut[i]]]
            e = np.unique(np.round(e, 2)); e = e[np.abs(e[:, None] - d[None]).min(1) > 1.5] if len(e) else e
            if len(e): e = e[np.r_[True, np.diff(e) > 1.5]]
            v = np.r_[d, e]; o = np.argsort(v, kind='stable'); k = np.empty(len(v), int)
            for q in range(len(v)):
                key = (n[q], rail) if q < len(d) else (i, q, 0)           # a few viaducts wrongly share a point with the road below, so rail and road never join
                if key not in ids: ids[key] = len(P); P.append((np.interp(v[q], d, p[:, 0]), np.interp(v[q], d, p[:, 1]))); own.append(i)
                k[q] = ids[key]
            s.idx[i], s.d[i] = k[o], v[o]; A.append(k[o][:-1]); B.append(k[o][1:]); D.append(np.maximum(np.diff(v[o]), .05)); Gr.append(np.full(len(v) - 1, GRADE[s.cls[i]]))
        s.P = np.array(P); s.node = {n: k for n, k in ids.items() if len(n) == 2}; s.A, s.B, s.D, s.Gr = [np.concatenate(v) for v in (A, B, D, Gr)]
        s.G = s.T(s.P[:, 0], s.P[:, 1]) + SURFACE; s.adj = defaultdict(list)
        for a, b, d, g in zip(s.A.tolist(), s.B.tolist(), s.D.tolist(), s.Gr.tolist()): s.adj[a].append((b, d, g)); s.adj[b].append((a, d, g))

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
        n = len(s.P); deck = np.zeros(n, bool); ground = np.zeros(n, bool); G = s.G; s.isup = deck
        rise = np.full(n, 6.5)
        for i in s.use: (deck if i in s.up else ground)[s.idx[i]] = True
        for i in s.up:
            if s.cls[i] == 'rail': rise[s.idx[i]] = RISE['rail']
        for i, t in enumerate(s.tags):                                  # a tunnel mouth is at ground level too
            if hidden(t) and kind(t) and kind(t)[0] != 'path' and layer(t) <= 0 and t.get('tunnel') != 'building_passage':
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
        Z = np.where(deck, G + H, G); need = np.full(n, -np.inf)
        side = s.beside(deck)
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
            free = deck | (Z > G + .02); free &= ~(ground & deck & (Z <= G + .02))
            Z = s.smooth(Z, free, np.maximum(G, need), side, 25)
        s.Z = Z; s.free = free; s.need = need
        s.ways = {i: (s.d[i], s.P[s.idx[i]], Z[s.idx[i]], Z[s.idx[i]] - G[s.idx[i]]) for i in s.use}

    def beside(s, deck):
        """Pairs of samples on different ways whose surfaces overlap side by side, such as a slip road joining or twin tracks."""
        own = np.full(len(s.P), -1); dr = np.zeros((len(s.P), 2)); hf = np.zeros(len(s.P))
        for i in s.use: k = s.idx[i]; own[k] = i; dr[k] = np.gradient(s.P[k], axis=0); hf[k] = s.half[i]
        dr /= np.maximum(np.hypot(*dr.T), 1e-6)[:, None]; near = np.nonzero(deck)[0]; p = cKDTree(s.P[near]).query_pairs(16, output_type='ndarray'); a, b = near[p].T
        v = s.P[b] - s.P[a]; across = np.abs(v[:, 0] * -dr[a, 1] + v[:, 1] * dr[a, 0]); along = np.abs((v * dr[a]).sum(1))
        k = (own[a] != own[b]) & (np.abs((dr[a] * dr[b]).sum(1)) > .92) & (across < hf[a] + hf[b] + .5) & (along < 8); a, b = a[k], b[k]
        rail, lay = np.array([s.cls[i] == 'rail' for i in own]), np.array([s.lay[i] for i in own]); same = rail[a] == rail[b]; top = (lay[a] > lay[b]) | (lay[a] == lay[b]) & rail[a]; s.over = np.where(top, a, b)[~same], np.where(top, b, a)[~same]      # one deck above another, as the railway over Tuas Viaduct
        return a[same], b[same]

    def smooth(s, Z, free, floor, side, turns):
        a, b = side; n = len(Z)
        for _ in range(turns):
            k = np.abs(Z[a] - Z[b]) < 2.5; i = np.r_[s.A, s.B, a[k], b[k]]; j = np.r_[s.B, s.A, b[k], a[k]]; w = np.r_[1 / np.maximum(s.D, 2), 1 / np.maximum(s.D, 2), np.full(2 * k.sum(), .3)]
            m = coo_matrix((w, (i, j)), (n, n)).tocsr(); t = np.asarray(m.sum(1)).ravel(); Z = np.where(free & (t > 0), np.maximum(.4 * Z + .6 * (m @ Z) / np.maximum(t, 1e-9), floor), Z)
        return Z

    def raised(s, i, tol=.04):
        """Stretches (a, b) of way i that leave the ground."""
        d, _, _, h = s.ways[i]
        if i in s.up: return [(0., float(d[-1]))]
        k = np.nonzero((h[1:] > tol) | (h[:-1] > tol))[0]; out = []
        for a in k:
            if out and out[-1][1] >= d[a] - 1e-6: out[-1][1] = float(d[a + 1])
            else: out.append([float(d[a]), float(d[a + 1])])
        return [tuple(o) for o in out]


def load(T):
    L = gpd.read_parquet(f'{WORK}/lines.parquet'); return Network(L, [json.loads(t) for t in L.tags], [json.loads(n) for n in L.nodes], T)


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
