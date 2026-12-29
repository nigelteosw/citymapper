"""Where the edges of every road really are, measured to the kerb lines LTA surveys.

From points along each centre line a ray goes out to the left and the right until it meets a kerb on the same level. Where there is none, as abroad or
on private roads, the width guessed from the number of lanes stands."""
from collections import defaultdict
import geopandas as gpd
import numpy as np
import shapely
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, minimum_filter1d
from roads import bores
from roads.bores import FAST, SLOW
from common import *

STEP, SPARE = 2.5, 7.5           # metres between rays, and how far past the guessed edge a kerb may lie: corners, lay-bys, bus bays
EASE = 8.                       # metres along for each metre an edge moves sideways where one way hands on to the next
SPILL = 1.                      # metres the smoothed paving may lie outside the edge found
LANE = 2.8                      # metres: no lane is squeezed narrower than this unless the kerbs themselves are closer
STEER = 12.
CROSS = 6                       # samples along a way within which a kerb is seen to change sides
ISLAND = 15.                    # metres: a kerb close to the line of a one-way road for longer than this is its edge, not an island
EDGE = .9                       # paint() and the traffic keep the outer lines of an expressway this far inside its sides
OPEN, JOIN = .45, 170.           # roads that join within so many metres, and are no farther apart in height, have no wall between them
UP, DOWN = ('1st level elevated', '2nd level elevated'), ('1st level depressed', '2nd level depressed')


def fetch():
    """Kerb pieces as (start, end, level): 1 raised, 0 on the ground, -1 sunk."""
    f = f'{WORK}/kerb.npz'
    if not os.path.exists(f):
        g = gpd.read_file(f'{RAW}/lta_kerb.geojson').to_crs(CRS); lv = g.Description.str.extract(r'LVL_NUM</th> <td>([^<]*)')[0]
        lv = np.where(lv.isin(UP), 1, np.where(lv.isin(DOWN), -1, 0)); p, k = shapely.get_parts(shapely.simplify(shapely.force_2d(g.geometry.values), .04), return_index=True); c, i = shapely.get_coordinates(p, return_index=True)
        j = np.nonzero(i[1:] == i[:-1])[0]; np.savez(f, a=c[j], b=c[j + 1], level=lv[k][i[j]])
    z = np.load(f); return z['a'], z['b'], z['level']


def lanes(t, half):
    try: return max(int(float(t['lanes'])), 1)
    except (KeyError, ValueError): return {'motorway': 3, 'motorway_link': 1, 'trunk_link': 1}.get(t.get('highway'), max(1, round(half / 1.75)))


def oneway(t): return t.get('oneway') in ('yes', '-1') or t.get('highway') in ('motorway', 'motorway_link') or t.get('junction') == 'roundabout'


def shoulders(total, N, i):
    """Left and right shoulder of tunnel i where it is `total` wide in all: whatever its lanes leave over."""
    k = N.cls[i] == 'express' or N.tags[i].get('highway', '').startswith(('motorway', 'trunk')); a, b = SLOW - EDGE, FAST - EDGE; spare = np.clip(total - lanes(N.tags[i], N.half[i]) * 3.6 - 2 * EDGE, 0, a + b if k else 0); return spare * a / (a + b), spare * b / (a + b)


def taper(u, e, slope=.2):
    """Let an edge widen by no more than 1 in 5, so that a bridge has no corners in its sides."""
    e = e.copy()
    for k in range(1, len(e)): e[k] = min(e[k], e[k - 1] + slope * (u[k] - u[k - 1]))
    for k in range(len(e) - 2, -1, -1): e[k] = min(e[k], e[k + 1] + slope * (u[k + 1] - u[k]))
    return e


def steer(u, m):
    """The middle of a lane, held to moving sideways by no more than 1 in STEER: a line that crosses a kerb would throw it from one side to the other."""
    far = np.abs(u[:, None] - u[None]) / STEER; return ((m[None] + far).min(1) + (m[None] - far).max(1)) / 2


class Kerbs:
    """sides[i] = (u, left, right): distances along way i and from its centre line to the kerbs either side."""
    oneway = staticmethod(oneway)
    def __init__(s, N):
        s.N = N; s.calm = {}; a, b, level = fetch(); fly = gpd.read_file(f'{RAW}/lta_flyover.geojson').to_crs(CRS); span = shapely.STRtree(shapely.make_valid(shapely.force_2d(fly.geometry.values[fly.TYP_CD.isin(['Flyover', 'Vehicular Bridge'])]))); tree = shapely.STRtree(shapely.linestrings(np.stack([a, b], 1))); s.sides = {}; P, V, H, W, U, own, room, end = [], [], [], [], [], [], [], [0]
        s.ids = [i for i in N.use if N.cls[i] != 'rail']
        tips = np.array([N.xy[i][e][:2] for i in N.under if i in N.long for e in (0, -1)]).reshape(-1, 2); mouths = cKDTree(tips) if len(tips) else None
        s.mouth = lambda i, e: mouths is not None and i not in N.under and mouths.query(N.xy[i][e][:2])[0] < 1.5        # whether end e of way i is at a tunnel's mouth
        for i in s.ids:
            xy = N.xy[i]; d = N.long[i]; n = max(int(round(d[-1] / STEP)), 1); u = np.linspace(0, d[-1], n + 1); q = np.c_[np.interp(u, d, xy[:, 0]), np.interp(u, d, xy[:, 1])]
            t = np.c_[np.interp(np.clip(u + .6, 0, d[-1]), d, xy[:, 0]) - np.interp(np.clip(u - .6, 0, d[-1]), d, xy[:, 0]), np.interp(np.clip(u + .6, 0, d[-1]), d, xy[:, 1]) - np.interp(np.clip(u - .6, 0, d[-1]), d, xy[:, 1])]
            t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; own.append(np.full(len(u), i if oneway(N.tags[i]) and not s.mouth(i, 0) and not s.mouth(i, -1) else -1)); room.append(np.full(len(u), LANE * lanes(N.tags[i], N.half[i]))); P.append(q); V.append(np.c_[-t[:, 1], t[:, 0]]); H.append(np.full(len(u), 1 if i in N.up else -1 if i in N.under else 0)); W.append(np.full(len(u), N.half[i])); U.append(u); end.append(end[-1] + len(u))
        P, V, H, W, own, room = [np.concatenate(v) for v in (P, V, H, W, own, room)]; up = np.nonzero(H == 1)[0]; H[up] = 0; H[up[span.query(shapely.points(P[up]), predicate='dwithin', distance=3)[0]]] = 1; near = s.beside_line([s.hits(tree, a, b, level, P, V * sg, H, W, np.where(H == 0, own, -1)) for sg in (1, -1)], own, end, room)
        # a line drawn along one side of its road: a kerb close by counts when both together make a sensible width; otherwise it is an island in the middle
        (l0, l1, _), (r0, r1, _) = near; w = 2 * W; L, R = l1.copy(), r1.copy(); ok = np.isfinite(l0) & (np.abs(l0 + r1 - w) < 2.5); L[ok] = l0[ok]; ok = np.isfinite(r0) & ~ok & (np.abs(r0 + l1 - w) < 2.5); R[ok] = r0[ok]
        s.found = np.isfinite(L), np.isfinite(R); s.P, s.H = P, H; s.sunk = {i: (near[0][2][x:y] == -1) & (near[1][2][x:y] == -1) for i, x, y in zip(s.ids, end[:-1], end[1:])}
        for i, x, y, u in zip(s.ids, end[:-1], end[1:], U):
            w = N.half[i]; l, r = s.fill(L[x:y], u, w), s.fill(R[x:y], u, w)
            if oneway(N.tags[i]):                    # no kerb on the far side of one close by: the lanes still need their room
                l, r = np.where(~s.found[0][x:y] & (r < .4 * w), np.maximum(l, room[x:y] - r), l), np.where(~s.found[1][x:y] & (l < .4 * w), np.maximum(r, room[x:y] - l), r)
            s.sides[i] = u, l, r
        s.V = V; s.widen()

    def bore(s, i):
        """What the carriageway of a tunnel needs to the left and right of its centre line by LTA's Civil Design Criteria: lanes of 3.7 m, shoulders of 2.5 m
        by the slow lane and .9 m by the fast one, and as photos show a little more to the wall; on other roads little more than the lanes on other roads."""
        N = s.N; t = N.tags[i]; h = t.get('highway', ''); n = lanes(t, N.half[i])
        if N.cls[i] != 'express' and not h.startswith(('motorway', 'trunk')): return n * 1.75 + .6, n * 1.75 + .6
        return n * 1.85 + SLOW, n * 1.85 + FAST

    def planned(s, i):
        """Whether way i is an expressway tunnel, whose lanes are laid out by bores.py."""
        return i in s.N.bores.under and i in s.N.bores.fast

    def widen(s):
        """Tunnels as wide as their lanes and shoulders need. Kerbs surveyed underground are few, and often belong to the next road."""
        for i in s.N.under:
            if i in s.sides and s.planned(i): u = s.sides[i][0]; c, a, b = s.N.bores.profile(i, u); h = lanes(s.N.tags[i], 0) * bores.LANE / 2; s.sides[i] = u, h + SLOW + c + a, h + FAST - c + b
            elif i in s.sides: u, l, r = s.sides[i]; a, b = s.bore(i); s.sides[i] = u, np.clip(l, a, a + 1.), np.clip(r, b, b + 1.)
        s.calm.clear()

    def share(s):
        """Roads side by side below ground: where one runs into the other on the same level they are one open hall; everywhere else a wall stands between them,
        the larger road keeps its width, and what a road loses on one side it gains on the other."""
        N = s.N; ids = [i for i in s.ids if i not in N.up]; geo = N.geo[ids]; tree = shapely.STRtree(geo); below = np.array([i in N.under or bool((N.deep[i] > .3).any()) for i in ids]); at = {i: k for k, i in enumerate(ids)}
        own, k0, far, Z, U, shut = [], [], [], [], [], []; e = 0; roof = lambda i, u: (i in N.under) & (np.interp(u, N.ways[i][0], N.deep[i]) > 5.2)
        for i in s.ids:
            u = s.sides[i][0]; n = len(u)
            if i in at: own.append(np.full(n, at[i])); k0.append(np.arange(e, e + n)); far.append(np.c_[s.sides[i][1], s.sides[i][2]]); Z.append(np.interp(u, N.ways[i][0], N.ways[i][2])); U.append(u); shut.append(roof(i, u))
            e += n
        own, k0, far, Z, U, shut = map(np.concatenate, (own, k0, far, Z, U, shut)); room = np.full(far.shape, 99.); half = np.array([np.median(np.add(*s.sides[i][1:])) / 2 for i in ids]); N.links = {}
        sample = lambda w, u: np.array([N.idx[ids[k]][np.abs(N.d[ids[k]] - v).argmin()] for k, v in zip(w, u)], int)
        for side, sg in ((0, 1), (1, -1)):
            p, v = s.P[k0], s.V[k0] * sg; ray = shapely.linestrings(np.stack([p + v * .5, p + v * (far[:, side] + 13)[:, None]], 1)); a, b = tree.query(ray, predicate='intersects'); k = (own[a] != b) & (below[own[a]] | below[b]); a, b = a[k], b[k]
            x = shapely.intersection(ray[a], geo[b]); near = shapely.get_point(shapely.shortest_line(shapely.points(p[a]), x), -1); gap = shapely.distance(shapely.points(p[a]), x); u = shapely.line_locate_point(geo[b], near)
            q0, q1 = [shapely.get_coordinates(shapely.line_interpolate_point(geo[b], np.clip(u + o, 0, None))) for o in (-1, 1)]; t = q1 - q0; t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; k = (gap > 1) & (np.abs((t * v[a]).sum(1)) < .4); a, b, u, gap, t = a[k], b[k], u[k], gap[k], t[k]
            zb = np.array([np.interp(c, N.ways[ids[j]][0], N.ways[ids[j]][2]) for j, c in zip(b, u)]); same = shut[a] == np.array([roof(ids[j], c) for j, c in zip(b, u)], bool); dz = np.abs(zb - Z[a]); low = np.where(zb < Z[a], [roof(ids[j], c) for j, c in zip(b, u)], shut[a]); same |= gap < half[own[a]]; k = dz < np.where(low, 6., 6.8); rise = np.array([i in N.bores.rise for i in ids]); over = shapely.crosses(geo[own[a]], geo[b]) & (dz > 3.9) | (rise[own[a]] | rise[b]) & (dz > 5.2); k &= ~over; k[k] &= ~((dz[k] < OPEN) & same[k] & N.linked(sample(own[a[k]], U[a[k]]), sample(b[k], u[k]), np.ones(int(k.sum()), bool), JOIN)); a, b, u, gap, t = a[k], b[k], u[k], gap[k], t[k]
            face = np.where((t[:, 0] * -v[a, 1] + t[:, 1] * v[a, 0]) * sg > 0, side, 1 - side)                        # which side of the other road looks this way
            its = np.array([np.interp(c, *[s.sides[ids[j]][m] for m in (0, 1 + f)]) for j, c, f in zip(b, u, face)]); mine = far[a, side]; ha, hb = half[own[a]], half[b]
            big, small = np.maximum(gap * .5, np.minimum(mine, gap - 2.2)), gap - np.maximum(gap * .5, np.minimum(its, gap - 2.2)); lim = np.where(ha > hb + .6, big, np.where(hb > ha + .6, small, np.maximum(gap * mine / (mine + its), gap - its)))
            np.minimum.at(room, (a, np.full(len(a), side)), np.maximum(lim - .15, 1.8))
        got = np.minimum(far, room); lost = far - got; give = np.where(below[own], 1., 0.)[:, None] * lost[:, ::-1]; got = np.minimum(got + give, room); e = 0
        for i in s.ids:
            if i in at: u = s.sides[i][0]; n = len(u); g = got[e:e + n]; f = (lambda x: taper(u, x, .1)) if below[at[i]] else np.copy; s.sides[i] = u, f(g[:, 0]), f(g[:, 1]); e += n
        s.calm.clear(); s.meet()                                   # last: what steady() holds from here on is joined up, so never clear it again

    def chains(s):
        """Runs of ground ways that hand on to one another, each [(way, whether it runs backwards)] and whether it closes on itself. One hands on to the next
        where just those two ends meet, nearly in line, and nothing else joins: there the road is one road, however OSM has cut it."""
        N = s.N; ends, mid, mate = defaultdict(list), set(), {}
        for i in s.ids:
            ends[N.nodes[i][0]].append((i, 0)); ends[N.nodes[i][-1]].append((i, 1)); mid.update(N.nodes[i][1:-1])
        clear = {}                                                     # at a tunnel's mouth an edge stays where it is, since the tunnel's own do not move
        off = lambda i: clear[i] if i in clear else clear.setdefault(i, N.raised(i) + N.sunk(i) + [(v, v) for e, v in ((0, 0.), (-1, float(N.long[i][-1]))) if s.mouth(i, e)])
        for n, v in ends.items():
            if len(v) != 2 or n in mid or v[0][0] == v[1][0]: continue
            if any(i in N.up or i in N.under or any(a - .01 <= N.long[i][-1] * e <= b + .01 for a, b in off(i)) for i, e in v): continue
            if -float(s.heading(*v[0]) @ s.heading(*v[1])) > np.cos(np.radians(25)): mate[v[0]], mate[v[1]] = v[1], v[0]
        seen, out = set(), []
        for i in s.ids:
            if i in seen or (i, 0) not in mate and (i, 1) not in mate: continue
            j, e, back = i, 0, {i}
            while (j, e) in mate and mate[j, e][0] not in back: j, f = mate[j, e]; e = 1 - f; back.add(j)
            run, loop = [], False
            while True:
                run.append((j, e == 1)); seen.add(j)
                if (j, 1 - e) not in mate: break
                k, f = mate[j, 1 - e]
                if k in seen: loop = k == run[0][0]; break
                j, e = k, f
            out.append((run, loop))
        return out, clear

    def meet(s):
        """Where one way hands on to the next, both give the road the same edges, and what they differed by runs out at 1 in EASE. The way with more lanes
        does all the giving, as a lane drop tapers; otherwise they meet halfway. Paving and lanes are both treated so, each from its own edges."""
        N = s.N; s.paved = {}; chains, clear = s.chains()
        for run, loop in chains:
            u = [s.sides[i][0] for i, _ in run]; start = np.cumsum([0] + [v[-1] for v in u]); total = start[-1]; n = [lanes(N.tags[i], N.half[i]) for i, _ in run]; cut = np.cumsum([0] + [len(v) for v in u])
            x = [start[k] + np.clip(v[-1] - v[::-1] if back else v, 1e-3, v[-1] - 1e-3) for k, (v, (_, back)) in enumerate(zip(u, run))]      # distance along the chain, sample by sample as the chain runs
            X = np.concatenate(x)
            room = []                                                   # what an edge may move without touching a stretch that leaves the ground
            for v, (i, _) in zip(u, run): room.append(np.min([np.maximum(np.maximum(a - v, v - b), 0) for a, b in clear[i]], 0) / EASE if clear[i] else np.full(len(v), np.inf))
            for i, _ in run: s.paved[i] = s.smoothed(i)
            for edges in (s.paved, {i: s.steady(i, 1.5)[1:] for i, _ in run}):
                side = [np.concatenate([edges[i][::-1][q][::-1] if back else edges[i][q] for i, back in run]) for q in (0, 1)]        # left and right going along the chain
                move = [np.zeros(len(X)) for _ in (0, 1)]
                for k in range(len(run) if loop else len(run) - 1):
                    m = (k + 1) % len(run); at = start[k + 1]; d = X - at
                    if loop: d = (d + total / 2) % total - total / 2
                    for q in (0, 1):
                        here, there = side[q][cut[k + 1] - 1], side[q][cut[m]]
                        to = here if n[k] < n[m] else there if n[m] < n[k] else (here + there) / 2
                        c = np.where(d < 0, to - here, to - there); move[q] += np.sign(c) * np.maximum(np.abs(c) - np.abs(d) / EASE, 0)
                for w, (i, back) in enumerate(run):
                    r = slice(cut[w], cut[w + 1]); keep = room[w][::-1] if back else room[w]
                    new = [np.maximum(side[q][r] + np.clip(move[q][r], -keep, keep), np.minimum(side[q][r], .3)) for q in (0, 1)]
                    if back: new = [new[1][::-1], new[0][::-1]]
                    if edges is s.paved: s.paved[i] = new
                    else: s.calm[i] = s.calm[i][0], *new

    def smoothed(s, i):
        """The edges as paved: smoothed, though not far past a kerb that steps in."""
        u, l, r = s.sides[i]; return [np.minimum(gaussian_filter1d(e, 2, mode='nearest'), e + SPILL) if len(u) > 3 else e for e in (l, r)]

    def painted(s, i, v):
        """As lane(), without the shoulders of a tunnel: where its lanes are."""
        off, half = s.lane(i, v)
        if i not in s.N.under: return off, half
        if s.planned(i):
            l, r = off + half, half - off; c = s.N.bores.profile(i, v)[0]; h = lanes(s.N.tags[i], 0) * bores.LANE / 2 + EDGE; a, b = np.minimum(h + c, l), np.minimum(h - c, r); return (a - b) / 2, (a + b) / 2
        a, b = shoulders(2 * half, s.N, i); return off + (b - a) / 2, half - (a + b) / 2

    def carriageway(s, i):
        u = s.steady(i, 1.5)[0]; off, half = s.painted(i, u); return u, half + off, half - off

    @staticmethod
    def hits(tree, a, b, level, P, V, H, W, one):
        """Distance to the first kerb of any kind, and to the first that is not right in the middle of the road, with the level of that one.
        `one` is the way of each ray on a one-way road on the ground, else -1: a kerb that runs on beside such a road bounds it, however close the line is drawn."""
        near, far, what, close = np.full(len(P), np.inf), np.full(len(P), np.inf), np.zeros(len(P), int), np.zeros(len(P), int)
        for c in range(0, len(P), 200000):
            r = slice(c, c + 200000); p, v, w, h = P[r], V[r], W[r], H[r]; i, j = tree.query(shapely.linestrings(np.stack([p, p + v * (w + SPARE)[:, None]], 1)), predicate='intersects')
            e = b[j] - a[j]; q = a[j] - p[i]; det = v[i, 0] * e[:, 1] - v[i, 1] * e[:, 0]; k = np.abs(det) > .3 * np.hypot(*e.T); d = np.where(k, (q[:, 0] * e[:, 1] - q[:, 1] * e[:, 0]) / np.where(k, det, 1), np.inf)
            k &= np.where(h[i] == 1, level[j] == 1, np.where(h[i] < 0, level[j] == -1, level[j] < 1)) & (d > .3); np.minimum.at(near, c + i[k], d[k]); f = k & (d == near[c + i]); close[c + i[f]] = level[j[f]]; k &= d > .4 * w[i]; np.minimum.at(far, c + i[k], d[k]); f = k & (d == far[c + i]); what[c + i[f]] = level[j[f]]
        return near, far, what, (one >= 0) & (near < .4 * W) & (close == 0), close      # a sunk kerb may belong to what runs below

    def heading(s, i, e):
        """Which way end e of way i points, into the way."""
        d = s.N.long[i]; xy = s.N.xy[i]; v = (d[-1], d[-1] - min(5, d[-1])) if e else (0, min(5, d[-1])); x, y = np.interp(v, d, xy[:, 0]), np.interp(v, d, xy[:, 1]); t = np.array([x[1] - x[0], y[1] - y[0]]); return t / max(np.hypot(*t), 1e-6)

    def beside_line(s, sides, own, end, room):
        """Takes a kerb that runs on close beside a one-way road's line for its edge, unless it and the kerb across leave no room for the lanes: then it is an
        island, as is a kerb that soon stops. A kerb is followed from one way into the next, since OSM cuts roads into short pieces."""
        n = len(own); near = np.concatenate([v[0] for v in sides]); cand = np.concatenate([v[3] for v in sides])
        on = cand[1:] & cand[:-1] & (np.r_[own, own][1:] == np.r_[own, own][:-1]) & (np.abs(np.diff(np.where(cand, near, 0))) < .6); run = np.r_[0, np.cumsum(~on)]
        root = np.arange(run[-1] + 1); long = np.bincount(run).astype(float)
        def find(k):
            while root[k] != k: root[k] = k = root[root[k]]
            return k
        ends = defaultdict(list)
        for i, x, y in zip(s.ids, end[:-1], end[1:]):
            if own[x] >= 0: ends[s.N.nodes[i][0]].append((s.heading(i, 0), x, 0)); ends[s.N.nodes[i][-1]].append((s.heading(i, 1), y - 1, 1))
        flips = []                                                      # a kerb on the left that is next on the right crosses the line, which then runs over an island or a divider: no edge
        for d in range(-CROSS, CROSS + 1):
            x = np.arange(max(0, -d), min(n, n - d)); k = x[cand[x] & cand[x + d + n] & (own[x] == own[x + d])]; flips += zip(k, k + d + n)
        for v in ends.values():
            for k, (t, a, e) in enumerate(v):
                for u, b, f in v[k + 1:]:
                    if -float(t @ u) < .9: continue
                    for q in (0, 1):
                        x, y = a + q * n, b + (1 - q if e == f else q) * n                     # two ways that face each other swap left and right
                        if cand[x] and cand[(y + n) % (2 * n)]: flips.append((x, (y + n) % (2 * n)))
                        if cand[x] and cand[y] and abs(near[x] - near[y]) < .8:
                            x, y = find(run[x]), find(run[y])
                            if x != y: root[y] = x; long[x] += long[y]
        group = np.array([find(k) for k in range(len(long))]); cand &= long[group][run] > ISLAND / STEP; group = group[run]
        cand &= ~np.isin(group, [g for x, y in flips if cand[x] and cand[y] for g in (group[x], group[y])]); runs = cand[:n], cand[n:]
        across = [np.where(k, v[0], v[1]) for k, v in zip(runs, sides)]; out = []
        for k, (near, far, what, _, close), other in zip(runs, sides, across[::-1]):
            k = k & (near + other >= room); far, what = np.where(k, near, far), np.where(k, close, what); out.append((np.where(near == far, np.inf, near), far, what))
        return out

    @staticmethod
    def fill(e, u, half):
        """Bridge the gaps at driveways and side roads, and keep the guess where no kerb is known for a while."""
        k = np.isfinite(e)
        if not k.any(): return np.full(len(u), half)
        x, y = u[k], e[k]; j = np.searchsorted(x, u); l, r = np.maximum(j - 1, 0), np.minimum(j, len(x) - 1); gap = np.where(k, 0, np.where((j > 0) & (j < len(x)), x[r] - x[l], 2 * np.minimum(np.abs(u - x[l]), np.abs(u - x[r])) + 20))
        flare = np.minimum(np.interp(u, x, y), half + 1.5 if len(x) < 4 else np.median(y) + 1.); return Kerbs.trim(np.where(k, e, np.where(gap < 30, flare, half)))

    @staticmethod
    def trim(e, n=7):
        """Take off what sticks out for less than n rays: there the ray slipped through the mouth of a driveway to a kerb farther back. Bus bays are longer, and an end that flares into a junction stays."""
        return e if len(e) < n + 2 else maximum_filter1d(minimum_filter1d(e, n, mode='nearest'), n, mode='nearest')

    def strips(s, i, parts):
        """The ground way i covers between its kerbs, along each stretch (a, b)."""
        u = s.sides[i][0]; l, r = s.paved.get(i) or s.smoothed(i); out = []
        for a, b in parts:
            v = np.unique(np.r_[a, b, u[(u > a + .2) & (u < b - .2)]]); q, n = s.line(i, v); L, R = q + n * np.interp(v, u, l)[:, None], q - n * np.interp(v, u, r)[:, None]
            out += [shapely.make_valid(shapely.simplify(shapely.Polygon(np.r_[L[k:k + 9], R[k:k + 9][::-1]]), .06)) for k in range(0, max(len(v) - 1, 1), 8)]
            out += [shapely.Point(q[k]).buffer(min(np.interp(v[k], u, l), np.interp(v[k], u, r)), quad_segs=3) for k in (0, -1)]
        return out

    def line(s, i, v):
        d, xy = s.N.long[i], s.N.xy[i]; at = lambda e: np.c_[np.interp(np.clip(e, 0, d[-1]), d, xy[:, 0]), np.interp(np.clip(e, 0, d[-1]), d, xy[:, 1])]
        t = at(v + .6) - at(v - .6); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; return at(v), np.c_[-t[:, 1], t[:, 0]]

    def lane(s, i, v, reach=1.5):
        """How far the middle of the carriageway lies to the left of the centre line at distances v, and half its width: the kerbs without bays and corners."""
        u, l, r = s.steady(i, reach); return (np.interp(v, u, l) - np.interp(v, u, r)) / 2, (np.interp(v, u, l) + np.interp(v, u, r)) / 2

    def steady(s, i, reach):
        if i not in s.calm:
            u, l, r = s.sides[i]; k = 9; reach = 9 if i in s.N.under else reach; s.calm[i] = u, *[taper(u, np.median(np.lib.stride_tricks.sliding_window_view(np.pad(np.minimum(e, np.median(e) + reach), k // 2, mode='edge'), k), 1)) for e in (l, r)]
            if i not in s.N.under and len(u) > 3:
                s.calm[i] = u, *[gaussian_filter1d(e, 3 if s.N.cls[i] in ('express', 'major') else 1.5, mode='nearest') for e in s.calm[i][1:]]      # an edge drifts in and out, it does not step
                # each side is held near its usual offset, which pinches a road whose line wanders across it: give back what the lanes need, as far as the kerbs allow
                want = np.minimum(l + r, LANE * lanes(s.N.tags[i], s.N.half[i])) - s.calm[i][1] - s.calm[i][2]
                if want.max() > 0:
                    a, b = [np.maximum(raw - e, 0) for raw, e in zip((l, r), s.calm[i][1:])]; short = np.clip(want, 0, a + b) / np.maximum(a + b, 1e-6)
                    s.calm[i] = u, *[e + gaussian_filter1d(short * d, 1.5, mode='nearest') for e, d in zip(s.calm[i][1:], (a, b))]
                    l, r = s.calm[i][1:]; m = steer(u, (l - r) / 2); s.calm[i] = u, (l + r) / 2 + m, (l + r) / 2 - m
        return s.calm[i]


if __name__ == '__main__':
    from roads.network import load; N = load(Terrain()); K = N.K; print(len(K.P), 'points')
    n = 0
    for c in ('express', 'major', 'minor', 'service'):
        w = [i for i in K.ids if N.cls[i] == c]; f, d = [], []; pos = {i: k for k, i in enumerate(K.ids)}; e = np.cumsum([0] + [len(K.sides[i][0]) for i in K.ids])
        for i in w: x = slice(e[pos[i]], e[pos[i] + 1]); g = K.found[0][x] & K.found[1][x]; f.append(g); d.append((K.sides[i][1] + K.sides[i][2] - 2 * N.half[i])[g])
        f, d = np.concatenate(f), np.concatenate(d); print(c, 'both kerbs found', round(f.mean() * 100), '%  width against the guess, m: 10/50/90 %', np.percentile(d, [10, 50, 90]).round(1))
