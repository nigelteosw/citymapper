"""Shapes for every stretch of road or track that leaves the ground, built from the heights in network.py.

Decks that meet are one surface: bends between two ways are mitred, a slip road takes the height of the road it joins, and parapets stop
where another deck begins. Low stretches stand on solid walls like a real abutment; high ones are girders on piers."""
import math
from collections import defaultdict
import numpy as np
import shapely
from roads.network import RANK, SURFACE

TOP = dict(express=33, major=33, minor=34, service=16, rail=36)      # bare surface, in the colour the same road has on the ground
LINED, CONCRETE, PARAPET = 33, 37, 45
CEILING, LINING, FLOOR, LAMP, BASE = 46, 47, 48, 49, 50       # inside a tunnel: roof, walls, unpainted road, and the strips of light
INSIDE = np.uint32(1 << 27)          # a painted road under a tunnel's roof, which the shader lights by lamps
HEAD, ROOF = 6., 5.2                # height inside a tunnel, and how deep a road must lie before it can have a roof
SECOND = np.uint32(1 << 26)          # set on the second triangle of a painted quad, so the shader can tell its corners apart
PLAIN, TRACK, FINE, LEVEL = 3, 4, 4., 1.8


class Cover:
    """Finds which other roads or tracks lie over a point, and their height there."""
    def __init__(s, N):
        s.N = N; s.id = np.array(N.use); s.tree = shapely.STRtree(N.geo[s.id]); s.half = np.array([N.half[i] for i in N.use]); s.far = np.array([max(max(N.K.steady(i, 1.5)[1]), max(N.K.steady(i, 1.5)[2])) if i in N.K.sides else N.half[i] for i in N.use]); s.rank = np.array([RANK[N.cls[i]] * 1000 + N.half[i] for i in N.use]) - s.id * 1e-7

    def at(s, p, margin):
        """Pairs (point, way, height of that way there) for points at least `margin` inside its edges."""
        g = shapely.points(p); a, b = s.tree.query(g, predicate='dwithin', distance=30.); d = shapely.distance(g[a], s.tree.geometries[b]); k = d < s.far[b] - margin; a, b, d = a[k], b[k], d[k]
        u = shapely.line_locate_point(s.tree.geometries[b], g[a]) if len(a) else np.zeros(0); z = np.empty(len(a)); ok = np.ones(len(a), bool); p = np.asarray(p); o = np.argsort(b, kind='stable'); cut = np.nonzero(np.diff(b[o]))[0] + 1
        for q in np.split(o, cut):
            if not len(q): continue
            i = s.id[b[q[0]]]; w = s.N.ways[i]; z[q] = np.interp(u[q], w[0], w[2])
            if i in s.N.K.sides:                                         # which side of the line the point lies on, and how far the road reaches there
                c, n = s.N.K.line(i, u[q]); v = p[a[q]] - c; y = (v * n).sum(1); off, half = s.N.K.lane(i, u[q]); past = np.abs(v[:, 0] * n[:, 1] - v[:, 1] * n[:, 0]) > .3
                ok[q] = np.where(past, d[q] < half - np.abs(off) - margin, np.abs(y - off) < half - margin)
            else: ok[q] = d[q] < s.half[b[q]] - margin
        return a[ok], b[ok], z[ok], u[ok]


def joins(spans, size):
    """Pairs of end sections, one of each span, where one road simply carries on as the next."""
    at = {}
    for num, s in enumerate(spans):
        for e in (0, 1):
            if isinstance(s['meet'][e], int): at[s['i'], s['meet'][e]] = size[num + 1] - 1 if e else size[num]
    return np.array([(k, at[j, i]) for (i, j), k in at.items() if (j, i) in at], int).reshape(-1, 2)


def ease(off, pin, u, size, ends):
    """Carry the shift of pinned sections on along each road, fading out at 4 cm a metre, so that a road leaves the one it joins without a step."""
    off, pin = off.copy(), pin.copy()
    for turn in range(4):
        out = off.copy()
        for a, b in zip(size[:-1], size[1:]):
            k = np.nonzero(pin[a:b])[0]
            if not len(k) or len(k) == b - a: continue
            x, v, w = u[a:b], off[a:b][k], u[a:b][k]; j = np.searchsorted(w, x); l, r = np.maximum(j - 1, 0), np.minimum(j, len(k) - 1); dl, dr = np.where(j > 0, x - w[l], 1e9), np.where(j < len(k), w[r] - x, 1e9)
            fade = lambda d, v: (lambda t: t * t * (3 - 2 * t))(np.clip(1 - d / np.maximum(np.abs(v) / .04, 8), 0, 1)); f, g = fade(dl, v[l]), fade(dr, v[r]); near = dl + dr < np.maximum(np.maximum(np.abs(v[l]), np.abs(v[r])) / .04, 16)
            t = np.clip(dl / np.maximum(dl + dr, 1e-6), 0, 1); t = t * t * (3 - 2 * t); y = np.where(near, v[l] * (1 - t) + v[r] * t, v[l] * f + v[r] * g); y[k] = v; out[a:b] = y
        if not len(ends) or turn == 3: return out
        i, j = ends.T; go = ~pin[i] & (np.abs(out[j]) > np.abs(out[i]) + .005); off[i[go]] = out[j[go]]; pin[i[go]] = True
        if not go.any(): return out
    return out


def build(N, gaps, style, info, water, only=None):
    """Returns deck faces (material, three corners, paint), piers (x, y, half, z0, z1), the footprints of all raised stretches, and the holes that open cuttings leave in the ground."""
    T = N.T; faces, piers, prints, holes = [], [], [], []; C = Cover(N); order = {i: k for k, i in enumerate(N.use)}
    def face(mat, a, b, c, d, w=0): faces.extend(((mat, (a, b, c), w), (mat, (a, c, d), w and w | SECOND)))
    ends, through = defaultdict(list), defaultdict(int)
    for i in N.use:
        n = N.nodes[i]; r = N.cls[i] == 'rail'; ends[n[0], r].append((i, 0)); ends[n[-1], r].append((i, 1))
        for m in n[1:-1]: through[m, r] += 1
    def out(i, e): p = N.xy[i]; v = p[-1] - p[-2] if e else p[0] - p[1]; return v / max(np.hypot(*v), 1e-6)     # direction leaving the way
    def fits(p, q):
        """How well one road carries on as another across a junction: how straight, then how alike."""
        k = -float(out(*p) @ out(*q)); return k - .02 * abs(N.half[p[0]] - N.half[q[0]]) - .05 * (N.cls[p[0]] != N.cls[q[0]]) if k > .85 else -1
    def partner(i, e):
        """The way that carries on from this end: the only other one there, or at a junction the one that fits best, if this one fits it best too."""
        k = (N.nodes[i][-e], N.cls[i] == 'rail'); v = [q for q in ends[k] if q[0] != i]
        if through[k] or not v or any(q != (i, e) and q[0] == i for q in ends[k]): return None
        if len(v) == 1: return v[0]
        best = max(v, key=lambda q: fits((i, e), q)); return best if fits((i, e), best) > 0 and max((q for q in ends[k] if q[0] != best[0]), key=lambda q: fits(best, q)) == (i, e) else None

    spans = []
    for i in N.use:
        for a, b, dug in [(*v, False) for v in N.raised(i)] + [(*v, True) for v in N.sunk(i)]:
            if only is not None and not only(N, i, a, b): continue
            d, xy, z, h = N.ways[i]; n, st = style(N.tags[i], N.cls[i], N.half[i] * 2); g = gaps(i)
            cuts = [v for u, k in g for v in (u - k, u + k) if a + .5 < v < b - .5]
            u = np.unique(np.r_[a, b, d[(d > a) & (d < b)], np.arange(a, b, FINE)[1:], cuts]); u = u[np.r_[True, np.diff(u) > .4]]
            if len(u) < 2: u = np.array([a, b])
            u[-1] = b
            q = np.c_[np.interp(u, d, xy[:, 0]), np.interp(u, d, xy[:, 1])]; v = np.diff(q, axis=0); v /= np.maximum(np.hypot(*v.T), 1e-6)[:, None]; f, t = np.r_[v[:1], v], np.r_[v, v[-1:]]
            off, half = N.K.lane(i, u) if i in N.K.sides else (np.zeros(len(u)), np.full(len(u), N.half[i])); off, half = off.copy(), half.copy(); meet = [None, None]
            for e in (0, 1):
                if (u[-1] < d[-1] - .1) if e else (u[0] > .1): meet[e] = 'ground'; continue
                m = partner(i, e)
                if m is None: continue
                w = -out(*m)                                             # heading of the next way, away from the join
                if e: t[-1] = w
                else: f[0] = -w
                meet[e] = m[0]
                if i in N.K.sides and m[0] in N.K.sides and not (N.K.planned(i) and N.K.planned(m[0])):
                    o2, h2 = [float(v[0]) for v in N.K.lane(m[0], np.array([N.long[m[0]][-1] if m[1] else 0.]))]; o2 = -o2 if m[1] == e else o2; near = np.clip(1 - (np.abs(u - u[-e])) / 12, 0, 1); half += near * (h2 - half[-e]) / 2; off += near * (o2 - off[-e]) / 2
            s = f + t; l = np.hypot(*s.T); s = np.where(l[:, None] > .2, s / np.maximum(l, 1e-6)[:, None], t); k = 1 / np.clip((s * t).sum(1), .6, 1); nrm = np.c_[-s[:, 1], s[:, 0]] * k[:, None]
            q = q + nrm * off[:, None]; spans.append(dict(i=i, u=u, q=q, n=nrm, half=half, z=np.interp(u, d, z), g=g, lanes=n, st=st, meet=meet, up=i in N.up, dug=dug))
            if not dug: prints.append((shapely.LineString(np.c_[q, spans[-1]['z']]), float(np.median(half)), N.cls[i]))
    if not spans: return faces, piers, prints, holes

    # --- what lies under or beside every section: heights to share, and edges that need no parapet
    size = np.cumsum([0] + [len(s['u']) for s in spans]); every = lambda f: np.concatenate([f(s) for s in spans])
    way = np.repeat([order[s['i']] for s in spans], np.diff(size)); mates = [{order[m] for m in s['meet'] if isinstance(m, int)} for s in spans]; span = np.repeat(np.arange(len(spans)), np.diff(size)); z0 = every(lambda s: s['z']); dug = np.repeat([s['dug'] for s in spans], np.diff(size))
    ground = {}; seen = {}; us = every(lambda s: s['u']); ends_ = joins(spans, size)
    for name, sg in (('l', 1), ('c', 0), ('r', -1)):
        p = every(lambda s: s['q'] + s['n'] * (s['half'] * sg)[:, None]); a, b, zb, ub = C.at(p, .15); ok = (b != way[a]) & (np.abs(zb - z0[a]) < LEVEL); a, b, zb, ub = [v[ok] for v in (a, b, zb, ub)]
        ok = np.array([y not in mates[span[x]] for x, y in zip(a, b)], bool); seen[name] = p, *[v[ok] for v in (a, b, zb, ub)]
    fix = np.zeros(len(z0)); mids = {}                                     # how far each centre line has moved to meet the roads it joins; those in turn move the roads that join it
    for num, s in enumerate(spans): mids.setdefault(way[size[num]], []).append(num)
    for turn in range(4):
        for name in 'clr' if turn == 3 else 'c':
            p, a, b, zb, ub = seen[name]; z = z0.copy(); best = np.full(len(z), -np.inf); np.maximum.at(best, a, C.rank[b]); win = (C.rank[b] == best[a]) & (C.rank[b] > C.rank[way[a]]); move = np.zeros(len(a))
            for q in np.nonzero(win)[0]:
                for num in mids.get(b[q], ()):
                    r = slice(size[num], size[num + 1])
                    if us[r][0] - .1 <= ub[q] <= us[r][-1] + .1: move[q] = np.interp(ub[q], us[r], fix[r])
            off = np.zeros(len(z)); pin = np.zeros(len(z), bool); off[a[win]] = zb[win] + move[win] - z0[a[win]]; pin[a[win]] = True; off = ease(off, pin, us, size, ends_)
            z = z0 + off
            if name == 'c': fix = off
            else: z = np.where(dug, z, np.maximum(z, T(p[:, 0], p[:, 1]) + SURFACE - .02))
            z[pin] -= .03; inside = np.zeros(len(z), bool); inside[a] = True; ground[name] = (p, z, inside)
    moved = {}
    for num, s in enumerate(spans):
        f = fix[size[num]:size[num + 1]]; s['z'] = s['z'] + f; d, _, z, _ = N.ways[s['i']]; k = (d > s['u'][0] - 1e-6) & (d < s['u'][-1] + 1e-6) & (s['i'] not in moved or d > moved[s['i']])
        z[k] += np.interp(d[k], s['u'], f); moved[s['i']] = s['u'][-1] + 1e-6                      # traffic, lamps and pavements follow the deck as built
    prints = [(shapely.LineString(np.c_[s['q'], s['z']]), w, c) for s, (_, w, c) in zip([s for s in spans if not s['dug']], prints)]
    top = {k: T(ground[k][0][:, 0], ground[k][0][:, 1]) + SURFACE for k in 'lcr'}; roofed = np.repeat([s['i'] in N.under for s in spans], np.diff(size)) & (top['c'] - every(lambda s: s['z']) > ROOF)
    for k in 'lcr':                                                      # where one tunnel, or an exit's ramp, runs over another tunnel, its floor is what the lower one's roof stays under
        z = every(lambda s: s['z']); a, b, zb, _ = C.at(ground[k][0][:, :2], -.5); on = roofed[a] & (zb > z[a] + 3) & (zb < z[a] + HEAD + 1.2) & np.array([C.id[j] in N.under and bool(shapely.crosses(N.geo[C.id[j]], N.geo[C.id[i]])) or C.id[j] in N.bores.rise and h > 5.8 for i, j, h in zip(way[a], b, zb - z[a])], bool); np.minimum.at(top[k], a[on], zb[on] - .3)
    for num, s in enumerate(spans):                                      # the ground is open over a cutting
        if not s['dug']: continue
        r = slice(size[num], size[num + 1]); l, m, o = ground['l'][0][r], ground['r'][0][r], roofed[r]
        for k in range(len(l) - 1):
            if not (o[k] and o[k + 1]): holes.append(shapely.Polygon([l[k], m[k], m[k + 1], l[k + 1]]).buffer(.04, join_style='mitre'))
    holes = [g for g in holes if g.area > .1]; water = list(water) + holes; wet = shapely.STRtree(water) if len(water) else None; mid = every(lambda s: s['q']); tz = T(mid[:, 0], mid[:, 1]); pool = np.zeros(len(mid), bool)
    if wet is not None: pool[wet.query(shapely.points(mid), predicate='intersects')[0]] = True

    rails = []; tips = [(num, e) for num, s in enumerate(spans) if s['dug'] for e in (0, -1) if roofed[size[num + 1] - 1 if e else size[num]]]; at_ = np.array([(*spans[n]['q'][e], spans[n]['z'][e]) for n, e in tips]).reshape(-1, 3)
    near = shapely.STRtree(shapely.points(at_[:, :2])).query(shapely.points(at_[:, :2]), predicate='dwithin', distance=2.5) if len(tips) else ((), ()); carried = {a for a, b in zip(*near) if a != b and abs(at_[a, 2] - at_[b, 2]) < 2}
    for k, (num, e) in enumerate(tips): spans[num].setdefault('front', []).extend([] if k in carried else [e])       # a roof that begins where one mapped way takes over from another
    def hall(p, z, own):
        """Whether another tunnel already lies open here, so that no entrance belongs."""
        _, b, zb, _ = C.at(np.array([p]), .3); return any(y != own and C.id[y] in N.under and abs(h - z) < 2 and T(p[0], p[1]) + SURFACE - h > ROOF - .3 for y, h in zip(b, zb))
    def over(l, m, lo, hi, own):
        """The height a front over an entrance must stop at, under any other road's floor that lies across it, as where one tunnel runs over another."""
        _, b, zb, _ = C.at(l + (m - l) * np.linspace(0, 1, 5)[:, None], .3); return min((h - .3 for y, h in zip(b, zb) if y != own and lo < h < hi), default=np.inf)
    for num, s in enumerate(spans):
        r = slice(size[num], size[num + 1]); i, u, hw = s['i'], s['u'], s['half']; c = N.cls[i]; rail = c == 'rail'
        if s['dug']: trench(N, s, r, ground, top, roofed[r], way[size[num]], TOP[c], face, rails, faces, info, hall, over); s.update(depth=np.zeros(len(u)), w=2 * float(np.median(hw))); continue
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
                    if not (ins[a] and ins[b]): rails.append((way[size[num]], None, e[a], e[b], nr[a] * sg, nr[b] * sg, curb))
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
        s.update(u=u, z=z, q=q, depth=depth, w=2 * float(np.median(hw)))

    # --- parapets, cut wherever they would stand in another road
    if rails:
        n = [max(int(np.hypot(*(q[3] - q[2])[:2]) / .7), 1) for q in rails]; t = [(np.arange(k) + .5) / k for k in n]; at = np.concatenate([q[2] + (q[3] - q[2]) * f[:, None] - np.c_[q[4] + (q[5] - q[4]) * f[:, None], np.zeros(len(f))] * .15 for q, f in zip(rails, t)])
        own = np.repeat([q[0] for q in rails], n); a, b, zb, _ = C.at(at[:, :2], .25); wall = np.repeat([q[1] is not None for q in rails], n); k = (b != own[a]) & (np.abs(zb - at[a, 2]) < np.where(wall[a], .95, 1.2)); kin = {}
        for w, m in zip(way[size[:-1]], mates): kin.setdefault(w, set()).update(m)
        k &= np.array([y not in kin.get(x, ()) for x, y in zip(own[a], b)], bool)      # the road it carries on as is no other road, though its end may be wider
        a2, b2, z2, _ = C.at(at[:, :2], 1.); k2 = (b2 != own[a2]) & wall[a2] & (np.abs(z2 - at[a2, 2]) < .95)      # but no wall stands well inside any road
        clear = np.ones(len(at), bool); clear[a[k]] = False; clear[a2[k2]] = False; cut = np.cumsum([0] + n)
        lids = np.concatenate([q[1][1] + (q[1][2] - q[1][1]) * f if q[1] is not None and q[1][0] == LINING else np.full(len(f), -np.inf) for q, f in zip(rails, t)])     # a tunnel wall's top, where it is one
        a, b, zb, _ = C.at(at[:, :2], .3); k = (b != own[a]) & (zb > at[a, 2] + 3.5) & (zb < lids[a]); cap = np.full(len(at), np.inf); np.minimum.at(cap, a[k], zb[k] - .05)     # a ramp's floor that the wall would poke through
        for q, x, y in zip(rails, cut[:-1], cut[1:]):
            c = np.r_[False, clear[x:y], False].astype(int); m = y - x; _, up_, A, B, na, nb, curb = q
            runs = []
            for j, e in zip(np.nonzero(np.diff(c) > 0)[0], np.nonzero(np.diff(c) < 0)[0]):
                cuts = [j, *(j + 1 + np.nonzero(np.diff(np.isfinite(cap[x + j:x + e])))[0]), e]                    # split where a floor above begins or ends
                runs += [(v / m, w / m, cap[x + v:x + w].min()) for v, w in zip(cuts[:-1], cuts[1:])]
            for f, g, lim in runs:
                if up_:                                                  # a cutting's wall, up to the tunnel's roof or to the ground, where a parapet stands behind its edge
                    mat, za, zb_ = up_; a0, b0 = [A + (B - A) * v for v in (f, g)]; h0, h1 = min(za + (zb_ - za) * f, lim), min(za + (zb_ - za) * g, lim); at_h = lambda h: ((*a0[:2], min(a0[2] + h, h0)), (*b0[:2], min(b0[2] + h, h1)))
                    for m_, x0, x1 in ((BASE, 0, .95), (LINING, .95, 4.4), (CEILING, 4.4, 99)) if mat == LINING else ((mat, 0, 999),):     # a barrier, pale panels, and above them everything is dark
                        (p0, p1), (p2, p3) = at_h(x0), at_h(x1)
                        if max(p2[2] - p0[2], p3[2] - p1[2]) > .02: face(m_, p0, p1, p3, p2)
                    if mat == LINING or max(h0 - a0[2], h1 - b0[2]) < .8: continue
                    A_, B_ = np.array([*A[:2], za]), np.array([*B[:2], zb_]); ends_at = [(A_ + (B_ - A_) * v, -(na + (nb - na) * v)) for v in (f, g)]
                else: ends_at = [(A + (B - A) * v, na + (nb - na) * v) for v in (f, g)]
                off = lambda k, o_, dz: (*(ends_at[k][0][:2] - ends_at[k][1] * o_), ends_at[k][0][2] + dz); line = [(0, 0), (-.02, curb), (.28, curb), (.28, 0)]
                for (o0, d0), (o1, d1) in zip(line[:-1], line[1:]): face(PARAPET, off(0, o0, d0), off(1, o0, d0), off(1, o1, d1), off(0, o1, d1))
                for v, end in ((0, f > 0), (1, g < 1)):                  # a flat end where the road opens
                    if end: w = [off(v, *p) for p in line]; face(PARAPET, *(w if v else w[::-1]))

    # --- piers, standing clear of whatever runs below
    want = []
    for num, s in enumerate(spans):
        u = s['u']
        for v in np.arange(u[0] + 17., u[-1] - 5, 32.) if not s['dug'] else ():
            for t in (0, 5, -5, 10, -10, 15, -15):
                if u[0] + 2 < v + t < u[-1] - 2: want.append((num, v, v + t))
    if want:
        x = np.array([[np.interp(v, spans[n]['u'], spans[n]['q'][:, k]) for k in (0, 1)] for n, _, v in want]); zt = np.array([np.interp(v, spans[n]['u'], spans[n]['z'] - spans[n]['depth']) for n, _, v in want]); e = np.array([[np.interp(v + .5, spans[n]['u'], spans[n]['q'][:, k]) for k in (0, 1)] for n, _, v in want]) - x; e /= np.maximum(np.hypot(*e.T), 1e-6)[:, None]; left = np.c_[-e[:, 1], e[:, 0]]
        col = np.array([spans[n]['w'] for n, _, _ in want]); col = np.where(col >= 17, col * .27, 0)[:, None]; a, b, zb, _ = C.at(np.r_[x + left * col, x - left * col], -1.4); a %= len(want)     # where pier() will put its columns
        me = np.array([order[spans[n]['i']] for n, _, _ in want]); bad = np.zeros(len(want), bool); bad[a[(b != me[a]) & (zb < zt[a] - 1.5)]] = True; done = set(); zg = T(x[:, 0], x[:, 1])
        for k, (n, v, at) in enumerate(want):
            if bad[k] or (n, v) in done: continue
            done.add((n, v)); s = spans[n]
            if zt[k] - zg[k] > 2.5: pier(face, piers, x[k], left[k], s['w'], float(zg[k]), float(zt[k]))
    return faces, piers, prints, holes


def trench(N, s, r, ground, top, roofed, own, plain, face, rails, faces, info, hall, over):
    """A road below ground: its surface, walls to either side, and a lit roof once it is deep enough for one."""
    u, hw, z, nr, q = s['u'], s['half'], s['z'], s['n'], s['q']; L, R = [np.c_[ground[k][0][r], ground[k][1][r]] for k in 'lr']; tl, tc, tr = [top[k][r] for k in 'lcr']; joint = np.zeros(len(u), bool)
    for a, k in s['g']: joint |= np.abs(u - a) < k + .5
    lid = np.minimum(z + HEAD, np.minimum(np.minimum(tl, tr), tc) - .35); keep = [0]
    for k in range(1, len(u) - 1):
        a = keep[-1]; f = (u[a + 1:k + 1] - u[a]) / (u[k + 1] - u[a]); far = max(np.abs(e[a + 1:k + 1] - e[a] - f[:, None] * (e[k + 1] - e[a])).max() for e in (L, R, np.c_[tl, tr, lid]))
        if far > .06 or u[k + 1] - u[a] > 40 or roofed[k] != roofed[k + 1] or roofed[k] != roofed[k - 1] or joint[k] != joint[k + 1] or joint[k] != joint[k - 1]: keep.append(k)
    keep.append(len(u) - 1); up = lambda e, h: (e[0], e[1], h); (o, h), (po, ph) = N.K.lane(s['i'], u), N.K.painted(s['i'], u); half = np.maximum(h, .1)
    soft = lambda k: tuple(max(float(v), 0.) * hw[k] / half[k] for v in (o[k] + h[k] - po[k] - ph[k], h[k] - o[k] - ph[k] + po[k]))      # shoulders, left and right
    for a, b in zip(keep[:-1], keep[1:]):
        shut = roofed[a] and roofed[b]
        if joint[a] and joint[b] or s['st'] == PLAIN: face(FLOOR if shut else plain, R[a], R[b], L[b], L[a], 0)
        else:
            f = [soft(k) if shut else (0, 0) for k in (a, b)]; l0, l1, r0, r1 = [E[k] + (F[k] - E[k]) * g[m] / (2 * hw[k]) for E, F, m in ((L, R, 0), (R, L, 1)) for k, g in zip((a, b), f)]
            face(LINED, r0, r1, l1, l0, info(u[a] % 12, s['lanes'], (hw[a] + hw[b] - sum(map(sum, f)) / 2) / 2, s['st']) | (INSIDE if shut else np.uint32(0)))
            if max(f[0][0], f[1][0]) > .05: face(FLOOR, l0, l1, L[b], L[a], 0); face(FLOOR, R[a], R[b], r1, r0, 0)
        for e, sg, t in ((L, 1, tl), (R, -1, tr)):
            if shut: rails.append((own, (LINING, lid[a], lid[b]), e[a], e[b], nr[a] * sg, nr[b] * sg, 0))
            else: rails.append((own, (CONCRETE, max(t[a], e[a][2]), max(t[b], e[b][2])), e[a], e[b], nr[a] * sg, nr[b] * sg, .9))
        if shut:
            face(CEILING, up(L[a], lid[a]), up(L[b], lid[b]), up(R[b], lid[b]), up(R[a], lid[a]))
            for f in ((-.55, 0, .55) if hw[a] > 9 else (-.5, .5) if hw[a] > 4.5 else (0,)):     # rows of short lamps
                for c in np.arange(math.ceil(u[a] / 5) * 5., u[b], 5.):
                    e = [((q[a] + nr[a] * (hw[a] * f + v)) * (1 - g) + (q[b] + nr[b] * (hw[b] * f + v)) * g, lid[a] + (lid[b] - lid[a]) * g - .08) for g in ((c - u[a]) / (u[b] - u[a]), min((c + 2.6 - u[a]) / (u[b] - u[a]), 1)) for v in (.17, -.17)]; face(LAMP, *(up(*e[k]) for k in (0, 2, 3, 1)))
    n = len(u); fronts = [(a, 1) if roofed[a] else (a + 1, -1) for a in range(n - 1) if roofed[a] != roofed[a + 1]] + [(n - 1, 1) if e else (0, -1) for e in s.get('front', ())]
    for k, way_out in fronts:                                                     # the front over each entrance
            t = np.array([nr[k][1], -nr[k][0]]) * way_out * 2.5
            if hall(q[k][:2] + t, z[k], own): continue
            out = nr[k] * .28; l, m = L[k][:2] + out, R[k][:2] - out; cap = over(l, m, lid[k] - .5, max(tl[k], tr[k]), own)
            if cap >= lid[k] + .05: face(CONCRETE, up(l, lid[k]), up(m, lid[k]), up(m, min(tr[k] + .9, cap)), up(l, min(tl[k] + .9, cap)))
    s.update(u=u[keep], z=z[keep], q=q[keep])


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
