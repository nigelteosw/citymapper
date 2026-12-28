"""Shapes for every stretch of road or track that leaves the ground, built from the heights in network.py.

Decks that meet are one surface: bends between two ways are mitred, a slip road takes the height of the road it joins, and parapets stop
where another deck begins. Low stretches stand on solid walls like a real abutment; high ones are girders on piers."""
import math
from collections import defaultdict
import numpy as np
import shapely
from network import RANK, SURFACE

TOP = dict(express=33, major=33, minor=34, service=16, rail=36)      # bare surface, in the colour the same road has on the ground
LINED, CONCRETE, PARAPET = 33, 37, 45
SECOND = np.uint32(1 << 26)          # set on the second triangle of a painted quad, so the shader can tell its corners apart
PLAIN, TRACK, FINE, LEVEL = 3, 4, 4., 1.8


class Cover:
    """Finds which other roads or tracks lie over a point, and their height there."""
    def __init__(s, N):
        s.N = N; s.id = np.array(N.use); s.tree = shapely.STRtree(N.geo[s.id]); s.half = np.array([N.half[i] for i in N.use]); s.rank = np.array([RANK[N.cls[i]] * 1000 + N.half[i] for i in N.use]) - s.id * 1e-7

    def at(s, p, margin):
        """Pairs (point, way, height of that way there) for points at least `margin` inside its edges."""
        g = shapely.points(p); a, b = s.tree.query(g, predicate='dwithin', distance=30.); d = shapely.distance(g[a], s.tree.geometries[b]); k = d < s.half[b] - margin; a, b = a[k], b[k]
        u = shapely.line_locate_point(s.tree.geometries[b], g[a]); z = np.empty(len(a)); o = np.argsort(b, kind='stable'); cut = np.nonzero(np.diff(b[o]))[0] + 1
        for q in np.split(o, cut):
            if len(q): w = s.N.ways[s.id[b[q[0]]]]; z[q] = np.interp(u[q], w[0], w[2])
        return a, b, z


def build(N, gaps, style, info, water, only=None):
    """Returns deck faces (material, three corners, paint), piers (x, y, half, z0, z1) and the footprints of all raised stretches."""
    T = N.T; faces, piers, prints = [], [], []; C = Cover(N); order = {i: k for k, i in enumerate(N.use)}
    def face(mat, a, b, c, d, w=0): faces.extend(((mat, (a, b, c), w), (mat, (a, c, d), w and w | SECOND)))
    ends, through = defaultdict(list), defaultdict(int)
    for i in N.use:
        n = N.nodes[i]; r = N.cls[i] == 'rail'; ends[n[0], r].append((i, 0)); ends[n[-1], r].append((i, 1))
        for m in n[1:-1]: through[m, r] += 1
    def partner(i, e):
        """The way that carries straight on from this end, if just one does."""
        k = (N.nodes[i][-e], N.cls[i] == 'rail'); v = [q for q in ends[k] if q != (i, e)]
        return v[0] if len(v) == 1 and not through[k] and v[0][0] != i else None
    def out(i, e): p = N.xy[i]; v = p[-1] - p[-2] if e else p[0] - p[1]; return v / max(np.hypot(*v), 1e-6)     # direction leaving the way

    spans = []
    for i in N.use:
        for a, b in N.raised(i):
            if only is not None and not only(N, i, a, b): continue
            d, xy, z, h = N.ways[i]; n, st = style(N.tags[i], N.cls[i], N.half[i] * 2); g = gaps(i)
            cuts = [v for u, k in g for v in (u - k, u + k) if a + .5 < v < b - .5]
            u = np.unique(np.r_[a, b, d[(d > a) & (d < b)], np.arange(a, b, FINE)[1:], cuts]); u = u[np.r_[True, np.diff(u) > .4]]; u[-1] = b
            q = np.c_[np.interp(u, d, xy[:, 0]), np.interp(u, d, xy[:, 1])]; v = np.diff(q, axis=0); v /= np.maximum(np.hypot(*v.T), 1e-6)[:, None]; f, t = np.r_[v[:1], v], np.r_[v, v[-1:]]
            half = np.full(len(u), N.half[i]); meet = [None, None]
            for e in (0, 1):
                if (u[-1] < d[-1] - .1) if e else (u[0] > .1): meet[e] = 'ground'; continue
                m = partner(i, e)
                if m is None: continue
                w = -out(*m)                                             # heading of the next way, away from the join
                if e: t[-1] = w
                else: f[0] = -w
                meet[e] = m[0]
                near = np.clip(1 - (np.abs(u - u[-e])) / 12, 0, 1); half += near * ((N.half[i] + N.half[m[0]]) / 2 - N.half[i])
            s = f + t; l = np.hypot(*s.T); s = np.where(l[:, None] > .2, s / np.maximum(l, 1e-6)[:, None], t); k = 1 / np.clip((s * t).sum(1), .6, 1); nrm = np.c_[-s[:, 1], s[:, 0]] * k[:, None]
            spans.append(dict(i=i, u=u, q=q, n=nrm, half=half, z=np.interp(u, d, z), g=g, lanes=n, st=st, meet=meet, up=i in N.up)); prints.append((shapely.LineString(np.c_[q, spans[-1]['z']]), N.half[i], N.cls[i]))
    if not spans: return faces, piers, prints

    # --- what lies under or beside every section: heights to share, and edges that need no parapet
    size = np.cumsum([0] + [len(s['u']) for s in spans]); every = lambda f: np.concatenate([f(s) for s in spans])
    way = np.repeat([order[s['i']] for s in spans], np.diff(size)); mates = [{order[m] for m in s['meet'] if isinstance(m, int)} for s in spans]; span = np.repeat(np.arange(len(spans)), np.diff(size)); z0 = every(lambda s: s['z'])
    ground = {}
    for name, sg in (('l', 1), ('c', 0), ('r', -1)):
        p = every(lambda s: s['q'] + s['n'] * (s['half'] * sg)[:, None]); a, b, zb = C.at(p, .15); ok = (b != way[a]) & (np.abs(zb - z0[a]) < LEVEL); a, b, zb = a[ok], b[ok], zb[ok]
        ok = np.array([y not in mates[span[x]] for x, y in zip(a, b)], bool); a, b, zb = a[ok], b[ok], zb[ok]
        z = z0.copy(); best = np.full(len(z), -np.inf); np.maximum.at(best, a, C.rank[b]); win = (C.rank[b] == best[a]) & (C.rank[b] > C.rank[way[a]]); z[a[win]] = zb[win] - .03
        if sg: z = np.maximum(z, T(p[:, 0], p[:, 1]) + SURFACE - .02)
        inside = np.zeros(len(z), bool); inside[a] = True; ground[name] = (p, z, inside)
    wet = shapely.STRtree(water) if len(water) else None; mid = every(lambda s: s['q']); tz = T(mid[:, 0], mid[:, 1]); pool = np.zeros(len(mid), bool)
    if wet is not None: pool[wet.query(shapely.points(mid), predicate='intersects')[0]] = True

    for num, s in enumerate(spans):
        r = slice(size[num], size[num + 1]); i, u, hw = s['i'], s['u'], s['half']; c = N.cls[i]; rail = c == 'rail'
        L, R = [np.c_[ground[k][0][r], ground[k][1][r]] for k in 'lr']; il, ic, ir = [ground[k][2][r] for k in 'lcr']; z, tg, wat = s['z'], tz[r], pool[r]; h = z - tg - SURFACE
        joint = np.zeros(len(u), bool)
        for a, k in s['g']: joint |= np.abs(u - a) < k + .5
        # drop sections that a straight line between their neighbours already describes
        keep = np.zeros(len(u), bool); keep[[0, -1]] = True; last = 0; same = lambda a, b: il[a] == il[b] and ir[a] == ir[b] and ic[a] == ic[b] and joint[a] == joint[b] and (h[a] > 2.6) == (h[b] > 2.6) and wat[a] == wat[b]
        for k in range(1, len(u) - 1):
            f = (u[last + 1:k + 1] - u[last]) / (u[k + 1] - u[last]); far = max(np.abs(e[last + 1:k + 1] - e[last] - f[:, None] * (e[k + 1] - e[last])).max() for e in (L, R))
            if far > .05 or u[k + 1] - u[last] > 32 or not same(k, k + 1) or not same(k - 1, k): keep[k] = True; last = k
        o = np.nonzero(keep)[0]; u, hw, L, R, il, ir, z, tg, wat, h, joint = [v[o] for v in (u, hw, L, R, il, ir, z, tg, wat, h, joint)]; q, nr = s['q'][o], s['n'][o]
        depth = np.clip(h * .22, .5, 1.9 if hw.max() > 3 else 1.5); low = (h < 2.6) & ~wat; E = lambda o_, dz: np.c_[q + nr * (hw * o_)[:, None], z + dz]
        rim = [np.c_[L[:, :2], L[:, 2] - .4], E(.55, -.5 * depth - .1), E(.42, -depth), E(-.42, -depth), E(-.55, -.5 * depth - .1), np.c_[R[:, :2], R[:, 2] - .4]]; rim = [L, *rim, R]
        curb = .45 if rail else 1.; foot = [np.c_[e[:, :2], np.minimum(T(e[:, 0], e[:, 1]) - .6, e[:, 2] - .3)] for e in (L, R)]
        for a in range(len(u) - 1):
            b = a + 1; plain = joint[a] and joint[b] or s['st'] == PLAIN
            if rail: mat, w = TOP['rail'], info(u[a] % 12, s['lanes'], hw[a], TRACK)
            elif plain: mat, w = TOP[c], 0
            else: mat, w = LINED, info(u[a] % 12, s['lanes'], (hw[a] + hw[b]) / 2, s['st'])
            face(mat, R[a], R[b], L[b], L[a], w)
            solid = low[a] and low[b] or max(h[a], h[b]) < .6 and not (wat[a] or wat[b])
            if solid:
                face(CONCRETE, L[a], L[b], foot[0][b], foot[0][a]); face(CONCRETE, R[b], R[a], foot[1][a], foot[1][b])
            else:
                for e, f in zip(rim[:-1], rim[1:]): face(CONCRETE, e[a], f[a], f[b], e[b])
                for k, other, turn in ((a, a - 1, 1), (b, b + 1, 0)):    # the abutment that a girder lands on
                    if low[k] and 0 <= other < len(u) or low[k] and k in (0, len(u) - 1): v = (L[k], R[k], foot[1][k], foot[0][k]); face(CONCRETE, *(v if turn else v[::-1]))
            if s['up'] and not rail or max(h[a], h[b]) > .8:
                for e, ins, sg in ((L, il, 1), (R, ir, -1)):
                    if ins[a] and ins[b]: continue
                    off = lambda k, o_, dz: (*(e[k, :2] - nr[k] * sg * o_), e[k, 2] + dz)
                    line = [(0, 0), (-.02, curb), (.28, curb), (.28, 0)]
                    for (o0, d0), (o1, d1) in zip(line[:-1], line[1:]): face(PARAPET, off(a, o0, d0), off(b, o0, d0), off(b, o1, d1), off(a, o1, d1))
        for e in (0, 1):
            k = -e; key = (N.nodes[i][-e], rail)
            if s['meet'][e] is not None: continue
            if len(ends[key]) + through[key] == 1:                        # a deck that stops in mid air, as at a building, is closed off
                if h[k] > .6: face(CONCRETE, *[v[k] for v in ((L, R, rim[4], rim[3]) if e else (R, L, rim[3], rim[4]))])
                continue
            v = -nr[k] if e else nr[k]; back = np.array([-v[1], v[0]]) * hw[k]; v = v * hw[k]; ring = [q[k] + v * math.cos(t) + back * math.sin(t) for t in np.linspace(0, math.pi, 6)]      # a round end fills the corner where roads meet at an angle
            if back @ (q[k] - q[k - 1 if e else 1]) < 0: ring = [2 * q[k] - p for p in ring]
            zr = z[k] - .05; mat = TOP[c]
            for f, g in zip(ring[:-1], ring[1:]):
                t = [(*q[k], zr), (*f, zr), (*g, zr)]
                if (f[0] - q[k][0]) * (g[1] - q[k][1]) - (f[1] - q[k][1]) * (g[0] - q[k][0]) < 0: t = [t[0], t[2], t[1]]
                faces.append((mat, tuple(t), 0))
        s.update(u=u, z=z, q=q, depth=depth, w=2 * N.half[i])

    # --- piers, standing clear of whatever runs below
    want = []
    for num, s in enumerate(spans):
        u = s['u']
        for v in np.arange(u[0] + 17., u[-1] - 5, 32.):
            for t in (0, 5, -5, 10, -10, 15, -15):
                if u[0] + 2 < v + t < u[-1] - 2: want.append((num, v, v + t))
    if want:
        x = np.array([[np.interp(v, spans[n]['u'], spans[n]['q'][:, k]) for k in (0, 1)] for n, _, v in want]); zt = np.array([np.interp(v, spans[n]['u'], spans[n]['z'] - spans[n]['depth']) for n, _, v in want]); a, b, zb = C.at(x, -1.4)
        me = np.array([order[spans[n]['i']] for n, _, _ in want]); bad = np.zeros(len(want), bool); bad[a[(b != me[a]) & (zb < zt[a] - 1.5)]] = True; done = set(); zg = T(x[:, 0], x[:, 1])
        for k, (n, v, at) in enumerate(want):
            if bad[k] or (n, v) in done: continue
            done.add((n, v)); s = spans[n]
            if zt[k] - zg[k] > 2.5:
                e = np.array([np.interp(at + .5, s['u'], s['q'][:, j]) for j in (0, 1)]) - x[k]; e /= max(np.hypot(*e), 1e-6); pier(face, piers, x[k], np.array([-e[1], e[0]]), s['w'], float(zg[k]), float(zt[k]))
    return faces, piers, prints


def pier(face, piers, c, n, w, zg, zt):
    """A hammerhead: octagonal column under a crosshead that tapers out to carry the girder."""
    t = np.array([n[1], -n[0]]); r = .85 if w < 8 else 1.1; at = [0.] if w < 17 else [-w * .27, w * .27]; arm = w * .36 if len(at) == 1 else w * .2
    for o in at:
        q = c + n * o; ring = [q + r * (math.cos(k * math.pi / 4 + .39) * t + math.sin(k * math.pi / 4 + .39) * n) for k in range(8)]
        for k in range(8): a, b = ring[k], ring[(k + 1) % 8]; face(CONCRETE, (*a, zg - 1), (*b, zg - 1), (*b, zt), (*a, zt))
        piers.append((*q, r * .6, zg - 1, zt))                          # solid core, which walkers bump into
        lo = min(2.4, (zt - zg) * .4); P = lambda e, f, z: (*(q + n * e + t * f), z)
        for f in (-1, 1): face(CONCRETE, P(-r, f, zt - lo), P(r, f, zt - lo), P(arm, f, zt - .7), P(-arm, f, zt - .7)); face(CONCRETE, P(-arm, f, zt - .7), P(arm, f, zt - .7), P(arm, f, zt), P(-arm, f, zt))
        for e in (-1, 1): face(CONCRETE, P(e * r, -1, zt - lo), P(e * r, 1, zt - lo), P(e * arm, 1, zt - .7), P(e * arm, -1, zt - .7)); face(CONCRETE, P(e * arm, -1, zt - .7), P(e * arm, 1, zt - .7), P(e * arm, 1, zt), P(e * arm, -1, zt))
