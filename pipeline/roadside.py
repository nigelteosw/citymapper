"""What stands along the roads and grows in the parks: dividers down the middle of roads, hedges and shrubs beside them, common signs, and planting in parks.
Called by furniture.py. Nobody maps these, so they go by rule, the same all over the island: a divider where two carriageways of one road run side by side, of the kind
such a gap usually has; planting on green ground that no one walks over; signs where the rules of the road ask for one. Speed limits, beacons at zebra crossings,
bollards and car park entrances stand where OpenStreetMap has them."""
import gzip
import json
import os
import numpy as np
import shapely
from common import OUT, WORK
from stations import approaches, mouths

LIMITS = 40, 50, 60, 70, 80, 90


def walks():
    """The lines people walk along (life.bin, written by streetlife.ts from an earlier build), and the bus stops."""
    f = f'{OUT}/life.bin'
    if not os.path.exists(f): return shapely.STRtree([]), np.zeros((0, 2))
    raw = open(f, 'rb').read(); raw = gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw; _, R, P, L, S = np.frombuffer(raw[:20], '<u4').astype(int); sizes = [R] * 3 + [P] * 2 + [L] * 4 + [S] * 8; n = sum(sizes)
    b = np.frombuffer(raw[20:], 'u1').astype('u4'); z = b[:n] | b[n:2 * n] << 8 | b[2 * n:3 * n] << 16; v = (z >> 1).astype('i8') ^ -(z & 1).astype('i8'); at = np.r_[0, np.cumsum(sizes)]; C = [np.cumsum(v[a:e]) for a, e in zip(at[:-1], at[1:])]
    xy = np.c_[C[3], C[4]] / 4; run = np.repeat(np.arange(R), C[0]); k = np.unique(run, return_counts=True)[1]; keep = k[run] > 1; lines = shapely.linestrings(xy[keep], indices=np.unique(run[keep], return_inverse=True)[1]); return shapely.STRtree(lines), np.c_[C[11], C[12]] / 8


class Roads:
    """Points along the roads that lie on the ground, each with its heading and how far the road reaches to either side."""
    def __init__(s, S, N, drive):
        s.S = S; s.N = N; s.at = []
        for i in drive:
            w = N[i]; xy = w['xy'][:, :2]; d = w['d']
            if w['lane'] is None or len(xy) < 2 or d[-1] < 12 or w['roof']: continue
            s.at.append(i)
    def along(s, i, step, start=0., stop=0.):
        """Samples of one way: distance, place, heading, and the road's reach to the left and the right; those off the ground are left out."""
        w = s.N[i]; d, xy = w['d'], w['xy'][:, :2]; u = np.arange(start, d[-1] - stop, step)
        if not len(u): return None
        p = np.c_[np.interp(u, d, xy[:, 0]), np.interp(u, d, xy[:, 1])]; e = np.c_[np.interp(u + .8, d, xy[:, 0]) - np.interp(u - .8, d, xy[:, 0]), np.interp(u + .8, d, xy[:, 1]) - np.interp(u - .8, d, xy[:, 1])]; a = np.arctan2(e[:, 1], e[:, 0]); v, l, r = w['lane']; z = np.interp(u, d, w['z'])
        for lo, hi, *_ in [*w['raised'], *w['sunk']]: z[(u > lo - 6) & (u < hi + 6)] = 1e9
        return u, p, a, np.interp(u, v, l), np.interp(u, v, r), z


def place(S, N, drive, T, rng, crossings, paths, areas, spots, parks, park_paths, zebras, put):
    """`put(kind, x, y, yaw, how, **more)` puts a piece down unless something is there already. Returns nothing."""
    R = Roads(S, N, drive); walk, stops = walks(); stop = shapely.STRtree(shapely.points(stops)) if len(stops) else None; big = shapely.STRtree(np.concatenate([np.asarray(S.polys[k], dtype=object) for k in ('major', 'express', 'minor')])); any_ = S.RT
    service = shapely.STRtree(np.asarray(S.polys['service'], dtype=object)); green = shapely.STRtree(np.concatenate([np.asarray(S.polys[k], dtype=object) for k in ('turf', 'grass', 'park')]))
    # where people go in and out of stations stays open; long pieces reach 4 m
    door = shapely.union_all([shapely.buffer(g, 2.5) for g in [*approaches(9.), *mouths()]]); shapely.prepare(door); put_ = put
    def put(kind, x, y, yaw, *how, **more): return not shapely.contains_xy(door, x, y) and put_(kind, x, y, yaw, *how, **more)
    def far(t, p, d):
        """Which points are more than d from everything in a tree."""
        ok = np.ones(len(p), bool)
        if t is not None and len(t.geometries) and len(p): ok[np.unique(t.query(shapely.points(p), predicate='dwithin', distance=d)[0])] = False
        return ok
    def on(t, p):
        ok = np.zeros(len(p), bool)
        if len(p): ok[np.unique(t.query(shapely.points(p), predicate='intersects')[0])] = True
        return ok
    def strip(kind, k, c, yaw, most, look=0):
        """Samples `k`, 2.1 m apart along one line and all free, as pieces as long as `most` samples. c: where each is; they end where something already stands."""
        free = [not S.near(*c[j], 1.) for j in k]; i = 0
        while i < len(k):
            n = 0
            while i + n < len(k) and n < most and free[i + n] and (n == 0 or k[i + n] == k[i + n - 1] + 1) and 1.8 * n <= np.hypot(*(c[k[i + n]] - c[k[i]])) <= 2.4 * n and abs(np.sin(yaw[k[i + n]] - yaw[k[i]])) < .06: n += 1
            if n: a, b = c[k[i]], c[k[i + n - 1]]; put(kind, *((a + b) / 2), (yaw[k[i]] if n == 1 else np.arctan2(*(b - a)[::-1])) - np.pi / 2, wide=(n - 1) * 1.05 + .06, look=look, size=1.)
            i += max(n, 1)
    level = lambda p, z: np.abs(z - T(p[:, 0], p[:, 1])) < .9
    left = lambda a: np.c_[-np.sin(a), np.cos(a)]
    gather = lambda want, step, **k: [(i, *q) for i in R.at if want(N[i]) for q in [R.along(i, step, **k)] if q is not None]

    # --- down the middle. To the right of a one-way road, as traffic keeps left, the next road within 14 m is its other half
    Q = gather(lambda w: w['cls'] in ('major', 'express', 'minor') and w['tags'].get('oneway') == 'yes' and not w['slip'] and 'link' not in w['tags'].get('highway', ''), 2.1)
    way = np.concatenate([np.full(len(q[1]), q[0]) for q in Q]); u, p, a, _, r, z = (np.concatenate([q[k] for q in Q]) for k in range(1, 7)); ok = level(p, z) & (np.mod(a, 2 * np.pi) < np.pi); u, p, a, r, z, way = u[ok], p[ok], a[ok], r[ok], z[ok], way[ok]; n = -left(a); gap = np.full(len(p), np.inf)
    for t in (.45, .7, 1., 1.4, 1.9, 2.5, 3.2, 4., 5., 6.2, 7.6, 9.2, 11., 13.):
        k = np.nonzero(~np.isfinite(gap))[0]; hit = on(big, p[k] + n[k] * (r[k] + t)[:, None]); gap[k[hit]] = t
    k = np.nonzero(np.isfinite(gap))[0]; hi = gap[k]; lo = hi * .7 - .1
    for _ in range(5): m = (lo + hi) / 2; hit = on(big, p[k] + n[k] * (r[k] + m)[:, None]); hi = np.where(hit, m, hi); lo = np.where(hit, lo, m)
    gap[k] = hi
    first = on(big, p + n * (r + .25)[:, None]); ok = np.isfinite(gap) & (gap > .45) & ~first; u, p, a, r, z, way, n, gap = (v[ok] for v in (u, p, a, r, z, way, n, gap)); fast = np.array([N[i]['cls'] == 'express' for i in way]); gap = np.maximum(gap - .05, .5)
    # the narrowest gap near by decides, so that one kind runs on and does not change with every metre
    for _ in range(2): same = np.r_[False, (way[1:] == way[:-1]) & (np.diff(u) < 5)]; gap[same] = np.minimum(gap[same], gap[np.nonzero(same)[0] - 1] + .12); nxt = np.r_[same[1:], False]; gap[nxt] = np.minimum(gap[nxt], gap[np.nonzero(nxt)[0] + 1] + .12)
    mid = p + n * (r + gap / 2)[:, None]; clear = far(crossings, mid, 3.2) & far(paths, mid, 1.6) & far(S.build, mid, .6) & far(S.deck, mid, .5) & far(S.posts, mid, .35) & far(any_, mid, .12) & far(S.wet, mid, .5)
    bare = far(S.trees, mid, .75); starts = np.r_[True, (way[1:] != way[:-1]) | (np.diff(u) > 5)]; length = np.bincount(np.cumsum(starts) - 1)[np.cumsum(starts) - 1] * 2.1
    long = clear & (length >= 9); wide_ = fast & (gap >= 3.4); slim = ~fast & (gap < 1.25); double = ~fast & (gap >= 3.6); seg = np.cumsum(starts)
    def lines(kind, want, off, most, look=lambda k: 0, turn=0.):
        """`off` metres from the road's edge, or the middle of the gap with None."""
        c = mid if off is None else p + n * (r + off)[:, None]; k = np.nonzero(want)[0]; k = k[far(any_, c[k], .15)]                  # other roads may run in between
        for q in np.split(k, np.nonzero((np.diff(k) > 1) | (np.diff(seg[k]) > 0))[0] + 1):
            if len(q): back(kind, q, c, most) if turn else strip(kind, q, c, a, most, look(q[0]))
    def back(kind, q, c, most):
        for i in range(0, len(q), most):
            j = q[i:i + most]
            if np.hypot(*(c[j[0]] - c[j[-1]])) > 2.4 * (len(j) - 1): j = j[:1]
            e = c[j[0]] - c[j[-1]] if len(j) > 1 else -np.array([np.cos(a[j[0]]), np.sin(a[j[0]])])
            if not any(S.near(*c[v], 1.) for v in j): put(kind, *((c[j[0]] + c[j[-1]]) / 2), np.arctan2(e[1], e[0]) - np.pi / 2, wide=(len(j) - 1) * 1.05 + .06, look=0, size=1.)
    lines('barrier', long & bare & fast & ~wide_, None, 4); lines('guard', long & wide_, .55, 2); lines('guard', long & wide_, gap - .55, 2, turn=np.pi); lines('fence', long & bare & slim, None, 1)
    tone = lambda k: int(way[k]) % 4; lines('hedge', long & bare & ~fast & ~slim & ~double, gap / 2, 6, tone); lines('hedge', long & double, .9, 6, tone); lines('hedge', long & double, gap - .9, 6, tone)
    for k in np.nonzero(long & bare & ((wide_ & (gap > 4.6)) | (~fast & (gap > 5.5))) & ((u / 2.1).astype(int) % 2 == 0))[0]:
        if (int(u[k] / 24) * 7 + way[k]) % 5 < 3: put(['shrub', 'flowers'][(int(u[k] / 24) + way[k]) % 2], *(mid[k] + rng.uniform(-.3, .3, 2)), rng.uniform(0, 6.28), size=.85)
    for k in np.nonzero(starts & clear & ~fast)[0]:                            # keep left, where traffic meets the divider's nose
        if length[k] > 24 and gap[k] < 8: put('keep', *(mid[k] - .9 * np.array([np.cos(a[k]), np.sin(a[k])])), a[k] + np.pi, look=0, size=.35)

    # --- beside the road: hedges, shrubs and flowers, in stretches, on green ground that nobody walks over
    for kinds, step, offs, share in ((('major',), 2.1, (3., 2.3, 1.1), .6), (('minor',), 2.1, (2.2, 1., 3.2), .28), (('express',), 2.1, (3.2, 6.5), .36)):
        for side in (1, -1):
            Q = gather(lambda w: w['cls'] in kinds and (side > 0 or w['tags'].get('oneway') != 'yes'), step, start=9., stop=9.)
            if not Q: continue
            way = np.concatenate([np.full(len(q[1]), q[0]) for q in Q]); u, p, a, l, r, z = (np.concatenate([q[k] for q in Q]) for k in range(1, 7)); ok = level(p, z); u, p, a, l, r, z, way = (v[ok] for v in (u, p, a, l, r, z, way)); reach = l if side > 0 else r; n = left(a) * side
            bit = (u // 31).astype(int); h = np.mod(np.sin(way * 12.9898 + bit * 78.233 + side * 3.1) * 43758.5453, 1); want = h < share; u, p, a, n, reach, way, h = (v[want] for v in (u, p, a, n, reach, way, h)); done = np.zeros(len(p), bool)
            for off in offs:
                c = p + n * (reach + off)[:, None]; ok = ~done & on(green, c); i = np.nonzero(ok)[0]; q = c[i]
                i = i[far(any_, q, .75) & far(service, q, 3.5) & far(walk, q, 1.25) & far(paths, q, 1.9) & far(crossings, q, 5) & far(stop, q, 9) & far(S.build, q, 1.1) & far(S.trees, q, .8) & far(S.posts, q, .5) & far(S.wet, q, .6) & far(S.pitch, q, .6) & far(S.deck, q, .5)]; done[i] = True
                f = h[i] / share; q = i[f < .55]
                for v in np.split(q, np.nonzero((np.diff(q) > 1) | (np.diff(way[q]) != 0))[0] + 1):
                    if len(v) > 2: strip('hedge', v, c, a, 6, int(way[v[0]]) % 4)
                for k, e in zip(i[f >= .55], f[f >= .55]):
                    if int(u[k] / step) % 4 == 0: put('shrub' if e < .8 else 'flowers', *(c[k] + rng.uniform(-.25, .25, 2)), rng.uniform(0, 6.28), size=.85)

    # --- signs, on the left where drivers look for them
    def post(kind, i, d, back, how, out=.75):
        """On the left of a way, `d` metres along it, facing the traffic that comes (or that should not, with `back` 0)."""
        q = R.along(i, 1e9, start=float(np.clip(d, .5, N[i]['d'][-1] - .5)))
        if q is None: return False
        _, p, a, l, _, z = q
        if not level(p, z)[0]: return False
        for o in (out, out + .5, out + 1.1):
            c = p + left(a) * (l + o)[:, None]
            if far(any_, c, .3)[0] and far(walk, c, .5)[0] and far(paths, c, 1.3)[0] and far(S.build, c, .5)[0] and far(S.trees, c, .45)[0] and far(S.posts, c, .5)[0]: return put(kind, *c[0], a[0] + (np.pi if back else 0), how, look=0, size=.35)
        return False
    have = []; ends = {}
    for i in R.at:
        for e, k in ((0, 0), (-1, 1)): ends.setdefault(N[i]['nodes'][e], []).append((i, k))
    for i in R.at:
        t = N[i]['tags']; v = t.get('maxspeed', '').split(' ')[0]
        if not v.isdigit() or int(v) not in LIMITS or N[i]['cls'] == 'service' or N[i]['slip'] or N[i]['d'][-1] < 40: continue
        q = N[i]['xy'][min(3, len(N[i]['xy']) - 1), :2]; a = np.arctan2(*(N[i]['xy'][-1, :2] - N[i]['xy'][0, :2])[::-1])
        if any(w == v and np.hypot(*(q - o)) < 520 and np.cos(a - b) > .3 for w, o, b in have[-400:]): continue
        if post(f'limit{v}', i, 22, 1, 'mapped'): have.append((v, q, a))
    through = {n for i in R.at for n in N[i]['nodes'][1:-1]}; lights = shapely.STRtree([shapely.Point(p) for p, t in spots(lambda t: t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals')])
    for i in R.at:
        w = N[i]; t = w['tags']; node = w['nodes'][-1]; here = ends.get(node, []); L_ = w['d'][-1]; one = t.get('oneway') == 'yes'; end = w['xy'][-1, :2]
        if w['cls'] != 'minor' or L_ < 25: continue
        on_ = any(N[j]['tags'].get('oneway') == 'yes' and k == 0 and j != i and np.cos(heading(N[j], 0) - heading(w, -1)) > .7 for j, k in here)
        if one and 'link' not in t.get('highway', '') and not on_: post('noentry', i, L_ - 4, 0, 'by rule')
        for e, k in ((-1, 1), (0, 0)):                                          # a side road that ends on a through road
            if one and not k or w['nodes'][e] not in through and len([j for j, _ in ends.get(w['nodes'][e], []) if N[j]['cls'] != 'service']) < 3: continue
            if not far(lights, w['xy'][[e], :2], 32)[0] or rng.random() > .7: continue
            if k: post('giveway', i, L_ - 5, 1, 'by rule')
            else:
                q = R.along(i, 1e9, start=5.)                                   # the other way round: its left is the way's right
                if q is not None and level(q[1], q[5])[0]:
                    c = q[1] - left(q[2]) * (q[4] + .8)[:, None]
                    if far(any_, c, .3)[0] and far(walk, c, .5)[0] and far(paths, c, 1.3)[0] and far(S.build, c, .5)[0] and far(S.trees, c, .45)[0] and far(S.posts, c, .5)[0]: put('giveway', *c[0], q[2][0], 'by rule', look=0, size=.35)
    for g in zebras:
        m = np.array(g.interpolate(.5, normalized=True).coords)
        if not far(lights, m, 22)[0]: continue      # those with lights have no beacons
        for e, o in ((0, 1), (-1, -2)):
            p, q = np.array(g.coords[e]), np.array(g.coords[o]); d = (p - q) / max(1e-6, np.hypot(*(p - q)))
            for side in (1.7, -1.7):
                for back in (0., .8, 1.6, -.6):
                    c = (p + d * back + np.array([-d[1], d[0]]) * side)[None]
                    if far(any_, c, .25)[0] and far(S.build, c, .4)[0] and far(S.trees, c, .4)[0] and not far(any_, c, 4)[0]: put('beacon', *c[0], 0., 'mapped', look=0, size=.3); break
    for g, half in park_paths:                                                  # a bollard on either side where a path comes out on a road
        for e, o in ((0, min(3., g.length)), (g.length, max(0., g.length - 3.))):
            q, w = (np.array(g.interpolate(v).coords[0]) for v in (e, o)); d = (q - w) / max(1e-6, np.hypot(*(q - w)))
            if far(any_, q[None], 4.)[0]: continue
            for back in (0., 1.2, 2.4):
                c = q - d * back + np.outer([half + .15, -half - .15], [-d[1], d[0]])
                if far(any_, c, .35).all() and far(S.build, c, .4).all() and far(S.trees, c, .4).all():
                    for v in c: put('bollard', *v, 0., 'by rule', look=0, size=.2)
                    break
    ways = shapely.STRtree([shapely.linestrings(N[i]['xy'][:, :2]) for i in R.at if N[i]['cls'] == 'service'])
    for g, t in areas(lambda t: t.get('amenity') == 'parking' and t.get('parking', 'surface') in ('surface', 'multi-storey') and t.get('access', 'yes') not in ('private', 'no')):
        if g.area < 700: continue
        for k in ways.query(g.boundary, predicate='intersects')[:1]:
            x = shapely.get_coordinates(shapely.intersection(ways.geometries[k], g.boundary))
            for off in (3.4, -3.4, 4.2, -4.2):
                if len(x) == 0: break
                e = ways.geometries[k]; u = e.project(shapely.Point(x[0])); q = np.array(e.interpolate(min(u + 1, e.length)).coords[0]) - np.array(e.interpolate(max(u - 1, 0)).coords[0]); b = np.arctan2(q[1], q[0]); c = (x[0] + off * np.array([-np.sin(b), np.cos(b)]))[None]; out = np.array(g.centroid.coords[0]) - c[0]
                if far(any_, c, .3)[0] and far(S.build, c, .5)[0] and far(S.trees, c, .5)[0] and far(paths, c, 1.2)[0]: put('parking', *c[0], b + (np.pi if np.cos(b) * out[0] + np.sin(b) * out[1] > 0 else 0), 'mapped', look=0, size=.35); break
    for i in R.at:                                                              # switch boxes and hydrants
        if N[i]['cls'] not in ('major', 'minor'): continue
        for d in np.arange(40 + i % 50, N[i]['d'][-1] - 15, 210.): post('cabinet' if int(d) % 2 else 'hydrant', i, d, int(d) % 2 == 0, 'by rule', 2.6 if int(d) % 2 else 1.1)

    # --- parks: planting along the paths and in clumps on the grass
    PT = shapely.STRtree(np.array([g for g, _ in park_paths], dtype=object)) if park_paths else None; spot, kind = [], []
    for g, half in park_paths:
        for u in np.arange(rng.uniform(2, 12), g.length - 2, 9.):
            if rng.random() > .7: continue
            q = np.array(g.interpolate(u).coords[0]); e = np.array(g.interpolate(min(g.length, u + .7)).coords[0]) - np.array(g.interpolate(max(0, u - .7)).coords[0]); nrm = np.array([-e[1], e[0]]) / max(1e-6, np.hypot(*e)) * rng.choice([1, -1]); c = q + nrm * (half + rng.uniform(1.1, 2.6)); w = ['shrub', 'ferns', 'flowers', 'ferns'][rng.integers(4)]
            for _ in range(rng.integers(1, 4)): spot.append(c + rng.uniform(-1.7, 1.7, 2)); kind.append(w)
    for g, t in parks:
        x0, y0, x1, y1 = g.bounds
        for _ in range(int(min(300, g.area / 550))):
            c = rng.uniform((x0, y0), (x1, y1))
            if not shapely.contains_xy(g, *c): continue
            w = ['shrub', 'shrub', 'flowers', 'ferns'][rng.integers(4)]
            for _ in range(rng.integers(2, 6)): spot.append(c + rng.normal(0, 1.5, 2)); kind.append(w)
    spot = np.array(spot); ok = S.free(spot, .55, tree=.35) & far(paths, spot, 1.9) & far(walk, spot, 1.3)
    for k in np.nonzero(ok)[0]: put(kind[k], *spot[k], rng.uniform(0, 6.28), size=.62)


def heading(w, e):
    xy = w['xy'][:, :2]; a, b = (xy[0], xy[min(2, len(xy) - 1)]) if e == 0 else (xy[max(-3, -len(xy))], xy[-1]); return np.arctan2(b[1] - a[1], b[0] - a[0])

