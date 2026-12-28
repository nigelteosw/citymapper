"""Where the edges of every road really are, measured to the kerb lines LTA surveys.

From points along each centre line a ray goes out to the left and the right until it meets a kerb on the same level. Where there is none, as abroad or
on private roads, the width guessed from the number of lanes stands."""
import geopandas as gpd
import numpy as np
import shapely
from common import *

STEP, SPARE = 2.5, 7.5           # metres between rays, and how far past the guessed edge a kerb may lie: corners, lay-bys, bus bays
UP, DOWN = ('1st level elevated', '2nd level elevated'), ('1st level depressed', '2nd level depressed')


def fetch():
    """Kerb pieces as (start, end, level): 1 raised, 0 on the ground, -1 sunk."""
    f = f'{WORK}/kerb.npz'
    if not os.path.exists(f):
        g = gpd.read_file(f'{RAW}/lta_kerb.geojson').to_crs(CRS); lv = g.Description.str.extract(r'LVL_NUM</th> <td>([^<]*)')[0]
        lv = np.where(lv.isin(UP), 1, np.where(lv.isin(DOWN), -1, 0)); p, k = shapely.get_parts(shapely.simplify(shapely.force_2d(g.geometry.values), .04), return_index=True); c, i = shapely.get_coordinates(p, return_index=True)
        j = np.nonzero(i[1:] == i[:-1])[0]; np.savez(f, a=c[j], b=c[j + 1], level=lv[k][i[j]])
    z = np.load(f); return z['a'], z['b'], z['level']


def taper(u, e, slope=.2):
    """Let an edge widen by no more than 1 in 5, so that a bridge has no corners in its sides."""
    e = e.copy()
    for k in range(1, len(e)): e[k] = min(e[k], e[k - 1] + slope * (u[k] - u[k - 1]))
    for k in range(len(e) - 2, -1, -1): e[k] = min(e[k], e[k + 1] + slope * (u[k + 1] - u[k]))
    return e


class Kerbs:
    """sides[i] = (u, left, right): distances along way i and from its centre line to the kerbs either side."""
    def __init__(s, N):
        s.N = N; s.calm = {}; a, b, level = fetch(); fly = gpd.read_file(f'{RAW}/lta_flyover.geojson').to_crs(CRS); span = shapely.STRtree(shapely.make_valid(shapely.force_2d(fly.geometry.values[fly.TYP_CD.isin(['Flyover', 'Vehicular Bridge'])]))); tree = shapely.STRtree(shapely.linestrings(np.stack([a, b], 1))); s.sides = {}; P, V, H, W, U, own, end = [], [], [], [], [], [], [0]
        s.ids = [i for i in N.use if N.cls[i] != 'rail']
        for i in s.ids:
            xy = N.xy[i]; d = N.long[i]; n = max(int(round(d[-1] / STEP)), 1); u = np.linspace(0, d[-1], n + 1); q = np.c_[np.interp(u, d, xy[:, 0]), np.interp(u, d, xy[:, 1])]
            t = np.c_[np.interp(np.clip(u + .6, 0, d[-1]), d, xy[:, 0]) - np.interp(np.clip(u - .6, 0, d[-1]), d, xy[:, 0]), np.interp(np.clip(u + .6, 0, d[-1]), d, xy[:, 1]) - np.interp(np.clip(u - .6, 0, d[-1]), d, xy[:, 1])]
            t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; P.append(q); V.append(np.c_[-t[:, 1], t[:, 0]]); H.append(np.full(len(u), 1 if i in N.up else -1 if i in N.under else 0)); W.append(np.full(len(u), N.half[i])); U.append(u); end.append(end[-1] + len(u))
        P, V, H, W = [np.concatenate(v) for v in (P, V, H, W)]; up = np.nonzero(H == 1)[0]; H[up] = 0; H[up[span.query(shapely.points(P[up]), predicate='dwithin', distance=3)[0]]] = 1; near = [s.hits(tree, a, b, level, P, V * sg, H, W) for sg in (1, -1)]
        # a line drawn along one side of its road: a kerb close by counts when both together make a sensible width; otherwise it is an island in the middle
        (l0, l1, _), (r0, r1, _) = near; w = 2 * W; L, R = l1.copy(), r1.copy(); ok = np.isfinite(l0) & (np.abs(l0 + r1 - w) < 2.5); L[ok] = l0[ok]; ok = np.isfinite(r0) & ~ok & (np.abs(r0 + l1 - w) < 2.5); R[ok] = r0[ok]
        s.found = np.isfinite(L), np.isfinite(R); s.P, s.H = P, H; s.sunk = {i: (near[0][2][x:y] == -1) & (near[1][2][x:y] == -1) for i, x, y in zip(s.ids, end[:-1], end[1:])}
        for i, x, y, u in zip(s.ids, end[:-1], end[1:], U): s.sides[i] = u, s.fill(L[x:y], u, N.half[i]), s.fill(R[x:y], u, N.half[i])
        s.share(P, V)

    def share(s, P, V):
        """Below ground a kerb is often missing, and the road beside is taken in as well. Two that run side by side divide the space between their centre lines."""
        N = s.N; ids = [i for i in s.ids if i not in N.up]; geo = N.geo[ids]; tree = shapely.STRtree(geo); below = np.array([i in N.under or bool(s.sunk[i].any()) for i in ids]); half = np.array([N.half[i] for i in ids]); at = {i: k for k, i in enumerate(ids)}
        own, k0, far = [], [], []; e = 0
        for i in s.ids:
            n = len(s.sides[i][0])
            if i in at: own.append(np.full(n, at[i])); k0.append(np.arange(e, e + n)); far.append(np.c_[s.sides[i][1], s.sides[i][2]])
            e += n
        own, k0, far = map(np.concatenate, (own, k0, far))
        for side, sg in ((0, 1), (1, -1)):
            p, v = P[k0], V[k0] * sg; a, b = tree.query(shapely.linestrings(np.stack([p + v * .5, p + v * (far[:, side] + 9)[:, None]], 1)), predicate='intersects'); k = (own[a] != b) & (below[own[a]] | below[b]); a, b = a[k], b[k]
            x = shapely.intersection(shapely.linestrings(np.stack([p[a] + v[a] * .5, p[a] + v[a] * (far[a, side] + 9)[:, None]], 1)), geo[b]); gap = shapely.distance(shapely.points(p[a]), x); u = shapely.line_locate_point(geo[b], shapely.get_point(shapely.shortest_line(shapely.points(p[a]), x), -1))
            q0, q1 = [shapely.get_coordinates(shapely.line_interpolate_point(geo[b], np.clip(u + o, 0, None))) for o in (-1, 1)]; t = q1 - q0; t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; k = (gap > 4) & (np.abs((t * v[a]).sum(1)) < .4)
            np.minimum.at(far, (a[k], np.full(int(k.sum()), side)), np.maximum(gap[k] * half[own[a[k]]] / (half[own[a[k]]] + half[b[k]]), 1.9))
        e = 0
        for i in s.ids:
            if i in at: n = len(s.sides[i][0]); s.sides[i] = s.sides[i][0], far[e:e + n, 0].copy(), far[e:e + n, 1].copy(); e += n

    @staticmethod
    def hits(tree, a, b, level, P, V, H, W):
        """Distance to the first kerb of any kind, and to the first that is not right in the middle of the road, with the level of that one."""
        near, far, what = np.full(len(P), np.inf), np.full(len(P), np.inf), np.zeros(len(P), int)
        for c in range(0, len(P), 200000):
            r = slice(c, c + 200000); p, v, w, h = P[r], V[r], W[r], H[r]; i, j = tree.query(shapely.linestrings(np.stack([p, p + v * (w + SPARE)[:, None]], 1)), predicate='intersects')
            e = b[j] - a[j]; q = a[j] - p[i]; det = v[i, 0] * e[:, 1] - v[i, 1] * e[:, 0]; k = np.abs(det) > .3 * np.hypot(*e.T); d = np.where(k, (q[:, 0] * e[:, 1] - q[:, 1] * e[:, 0]) / np.where(k, det, 1), np.inf)
            k &= np.where(h[i] == 1, level[j] == 1, np.where(h[i] < 0, level[j] == -1, level[j] < 1)) & (d > .3); np.minimum.at(near, c + i[k], d[k]); k &= d > .4 * w[i]; np.minimum.at(far, c + i[k], d[k]); f = k & (d == far[c + i]); what[c + i[f]] = level[j[f]]
        near[near == far] = np.inf; return near, far, what

    @staticmethod
    def fill(e, u, half):
        """Bridge the gaps at driveways and side roads, and keep the guess where no kerb is known for a while."""
        k = np.isfinite(e)
        if not k.any(): return np.full(len(u), half)
        x, y = u[k], e[k]; j = np.searchsorted(x, u); l, r = np.maximum(j - 1, 0), np.minimum(j, len(x) - 1); gap = np.where(k, 0, np.where((j > 0) & (j < len(x)), x[r] - x[l], 2 * np.minimum(np.abs(u - x[l]), np.abs(u - x[r])) + 20))
        flare = np.minimum(np.interp(u, x, y), half + 1.5 if len(x) < 4 else np.median(y) + 1.); return np.where(k, e, np.where(gap < 30, flare, half))

    def strips(s, i, parts):
        """The ground way i covers between its kerbs, along each stretch (a, b)."""
        u, l, r = s.sides[i]; out = []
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
            u, l, r = s.sides[i]; k = 9; s.calm[i] = u, *[taper(u, np.median(np.lib.stride_tricks.sliding_window_view(np.pad(np.minimum(e, np.median(e) + reach), k // 2, mode='edge'), k), 1)) for e in (l, r)]
        return s.calm[i]


if __name__ == '__main__':
    import json, time
    from network import Network
    L = gpd.read_parquet(f'{WORK}/lines.parquet'); N = Network(L, [json.loads(t) for t in L.tags], [json.loads(n) for n in L.nodes], Terrain()); K = N.K; print(len(K.P), 'points')
    n = 0
    for c in ('express', 'major', 'minor', 'service'):
        w = [i for i in K.ids if N.cls[i] == c]; f, d = [], []; pos = {i: k for k, i in enumerate(K.ids)}; e = np.cumsum([0] + [len(K.sides[i][0]) for i in K.ids])
        for i in w: x = slice(e[pos[i]], e[pos[i] + 1]); g = K.found[0][x] & K.found[1][x]; f.append(g); d.append((K.sides[i][1] + K.sides[i][2] - 2 * N.half[i])[g])
        f, d = np.concatenate(f), np.concatenate(d); print(c, 'both kerbs found', round(f.mean() * 100), '%  width against the guess, m: 10/50/90 %', np.percentile(d, [10, 50, 90]).round(1))
