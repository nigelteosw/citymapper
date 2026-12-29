"""More places modelled by hand from reference photos and published sizes: the National Stadium, Marina Bay Sands, Esplanade, Jewel Changi Airport,
the two conservatories at Gardens by the Bay, and Lau Pa Sat. Each function takes the mapped outline and ground height and returns coloured parts:
(rgb, triangles, detail size), or a Walls part where the renderer should draw windows and light them at night."""
import math
from collections import namedtuple
import numpy as np
import shapely
from models.shapes import _beam, _cap, _edges, _lathe, _post, _quad, _solid, _wall

#: upright walls with windows: segments (x0, y0, x1, y1) and their bottom and top heights
Walls = namedtuple('Walls', 'rgb seg z0 z1 floors')


def _parts(part, rgb, fine={}): return [(rgb[k], np.array(v), fine.get(k, 30.)) for k, v in part.items() if v]


class Shell:
    """A curved roof over an outline. rho runs from 0 at the crown to 1 at the outline, theta round it; lift is height as a function of rho."""
    def __init__(self, outline, crown, lift, n=720, spine=0.):
        self.c = np.array(crown, float); self.lift = lift; q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(outline)); u, v = q[1] - q[0], q[2] - q[1]; u = u if np.hypot(*u) > np.hypot(*v) else v; self.axis = u / np.hypot(*u); self.spine = spine      # share of the long axis taken by a level ridge
        a = np.arange(n + 1) * 2 * math.pi / n; ring = outline.exterior; R = max(np.hypot(*(shapely.get_coordinates(ring) - self.c).T)) + 5
        rays = shapely.linestrings([[self.c, self.c + R * np.array([math.cos(t), math.sin(t)])] for t in a]); self.r = np.array([shapely.distance(shapely.Point(self.c), shapely.intersection(r, ring)) for r in rays]); self.a = a
    def reach(self, t): return float(np.interp(t % (2 * math.pi), self.a, self.r))
    def at(self, rho, t, d=0.):
        q = self.reach(t) * np.array([math.cos(t), math.sin(t)]); k = self.axis * (q @ self.axis) * self.spine; return np.r_[self.c + k + (q - k) * rho, self.lift(min(rho, 1.)) + d]
    def over(self, x, y, d=0.):
        """The point of the shell above plan position x, y."""
        v = np.array([x, y]) - self.c; t = math.atan2(v[1], v[0]); return np.array([x, y, self.lift(min(np.hypot(*v) / self.reach(t), 1.)) + d])
    def out(self, rho, t):
        """Outward direction, square to the surface."""
        e = 1e-2; lo, hi = max(rho - e, 0), min(rho + e, .999); a = self.at(hi, t) - self.at(lo, t); b = self.at(max(rho, .02), t + e) - self.at(max(rho, .02), t - e); n = np.cross(a, b); n /= max(np.linalg.norm(n), 1e-9); return n if n[2] > 0 else -n


def dome(geom, z):
    """National Stadium. A 300 m spherical cap, 82.5 m high, of white triangular trusses. Pale cladding covers the upper part; below it open louvres show
    between the trusses. A slot runs from the south-west rim over the crown and is closed by two sliding panels, leaving a mouth that looks to the city."""
    c = np.array(geom.centroid.coords[0]) + (-6, -1); R, rise, a0 = 196., 70., 149.; foot = 12.5; ax = math.radians(39.5); u = np.array([math.cos(ax), math.sin(ax)]); n = np.array([-u[1], u[0]])      # u points up the slot, away from the mouth
    hh = lambda r, d=0.: z + foot + math.sqrt(max((R + d) ** 2 - r * r, 0)) - (R - rise)
    P = lambda r, t, d=0.: (c[0] + r * math.cos(t), c[1] + r * math.sin(t), hh(r, d))
    S = lambda s, w, d=0.: (*(c + u * s + n * w), hh(math.hypot(s, w), d))                                # the same surface in slot coordinates
    slot = lambda r, t: r * math.cos(t - ax) < 64 and abs(r * math.sin(t - ax)) < 37
    part = {k: [] for k in ('clad', 'seam', 'truss', 'louvre', 'panel', 'edge', 'dark', 'base', 'red', 'white', 'turf', 'deck')}
    N, lo = 120, 127.; radii = [0, 14, 28, 42, 56, 70, 84, 98, 112, lo]
    def patch(k, r0, r1, t0, t1, d=0., deep=2):
        """A piece of shell, cut finer where it meets the slot so that the edge comes out straight."""
        q = [(r0, t0), (r1, t0), (r1, t1), (r0, t1)]; hit = [slot(*v) for v in q]
        if all(hit): return
        if any(hit) and deep:
            rm, tm = (r0 + r1) / 2, (t0 + t1) / 2
            for v in ((r0, rm, t0, tm), (rm, r1, t0, tm), (r0, rm, tm, t1), (rm, r1, tm, t1)): patch(k, *v, d, deep - 1)
            return
        if slot((r0 + r1) / 2, (t0 + t1) / 2): return
        part[k] += _quad(*[P(r, t, d) for r, t in q])
    T = [2 * math.pi * i / N for i in range(N + 1)]
    for r0, r1 in zip(radii[:-1], radii[1:]):
        for i in range(N): patch('clad', r0, r1, T[i], T[i + 1])
    # louvres: thin sloping blades with dark gaps between them, down to the rim
    for i in range(N):
        for k in range(7): r = lo + 1 + k * 3.1; patch('louvre', r, r + 2., T[i], T[i + 1], .2, 0)
        patch('dark', lo - 8, a0, T[i], T[i + 1], -4., 0)
    # two families of trusses wind up from the rim in opposite directions and cross, making the diamond pattern
    M, rs = 30, np.linspace(a0, 40, 19)
    for sg in (-1, 1):
        for j in range(M):
            t = lambda r: 2 * math.pi * (j + .25) / M + sg * .62 * (1 - (r - 40) / (a0 - 40)) ** .8
            for r0, r1 in zip(rs[:-1], rs[1:]):
                if slot(r0, t(r0)) or slot(r1, t(r1)): continue
                bare = r0 > lo; part['truss' if bare else 'seam'] += _beam(P(r0, t(r0), .6 if bare else -.1), P(r1, t(r1), .6 if bare else -.1), 1.7 if bare else .7)
    for i in range(N):
        if not slot(a0, T[i]): part['truss'] += _beam(P(a0, T[i], .3), P(a0, T[i + 1], .3), 1.6)
        if not slot(lo, T[i]): part['truss'] += _beam(P(lo, T[i], .2), P(lo, T[i + 1], .2), .9)
    # trussed arches along both sides of the slot
    ss = np.linspace(-144, 64, 27)
    for w in (-38.5, 38.5):
        for a, b in zip(ss[:-1], ss[1:]): part['truss'] += _beam(S(a, w, .4), S(b, w, .4), 1.6) + _beam(S(a, w * .96, -5), S(b, w * .96, -5), .8) + _beam(S(a, w, .4), S(b, w * .96, -5), .5)
    # the sliding panels ride 3 m above the fixed roof and meet over the middle of the slot
    s0, s1, wide = -112., 70., 49.; sv, wv = np.linspace(s0, s1, 16), np.linspace(.5, wide, 7); lift = 4.
    for sg in (-1, 1):
        for a, b in zip(sv[:-1], sv[1:]):
            for w0, w1 in zip(wv[:-1], wv[1:]): part['panel'] += _quad(S(a, sg * w0, lift), S(b, sg * w0, lift), S(b, sg * w1, lift), S(a, sg * w1, lift))
            part['edge'] += _quad(S(a, sg * wide, .3), S(b, sg * wide, .3), S(b, sg * wide, lift), S(a, sg * wide, lift)); part['seam'] += _beam(S(a, sg * 17, lift), S(b, sg * 17, lift), .5) + _beam(S(a, sg * 33, lift), S(b, sg * 33, lift), .5)
        for w0, w1 in zip(wv[:-1], wv[1:]):
            part['edge'] += _quad(S(s1, sg * w0, .3), S(s1, sg * w1, .3), S(s1, sg * w1, lift), S(s1, sg * w0, lift)) + _quad(S(s0, sg * w0, -1), S(s0, sg * w1, -1), S(s0, sg * w1, lift), S(s0, sg * w0, lift))
            part['truss'] += _beam(S(s0, sg * w0, -5), S(s0, sg * w1, -5), .7) + _beam(S(s0, sg * w0, 0), S(s0, sg * w1, -5), .4) + _beam(S(s0, sg * w0, lift - .4), S(s0, sg * w1, lift - .4), 1.)
    for a, b in zip(sv[:-1], sv[1:]): part['dark'] += _beam(S(a, 0, lift - .2), S(b, 0, lift - .2), .9)
    # seating bowl and pitch, seen through the mouth
    bowl = lambda r, t: (c[0] + r * math.cos(t), c[1] + r * math.sin(t)); K = 90; tv = [2 * math.pi * i / K for i in range(K + 1)]; rng = np.random.default_rng(4)
    for i in range(K):
        mouth = abs((tv[i] - ax - math.pi + math.pi) % (2 * math.pi) - math.pi) < .28
        for k in range(10):
            r0, r1 = 66 + 7 * k, 73 + 7 * k; h0, h1 = [z + 1.5 + (.32 * k + .035 * k * k) * 4. * (.35 if mouth else 1.) for k in (k, k + 1)]
            q = [(*bowl(r0, tv[i]), h0), (*bowl(r1, tv[i]), h1), (*bowl(r1, tv[i + 1]), h1), (*bowl(r0, tv[i + 1]), h0)]; part['red' if rng.random() > .3 - .02 * k else 'white'] += _quad(*q)
    disc = shapely.Point(c).buffer(67, quad_segs=16); part['turf'] += _cap(disc, z + 1.4)
    # podium: dark panelled wall with a terrace on top
    drum = shapely.difference(shapely.make_valid(geom), shapely.Point(c).buffer(136, quad_segs=24)); outer = shapely.Polygon([r for p in shapely.get_parts(geom) if p.area > 1e4 for r in p.exterior.coords])
    part['deck'] += _cap(drum, z + 10.); part['base'] += _wall(outer, z - 1, z + 11.1); part['dark'] += _wall(shapely.Point(c).buffer(a0 - 2, quad_segs=24), z + 10, z + foot)
    rgb = dict(clad=0xc9ced2, seam=0xf0f2f3, truss=0xf4f5f5, louvre=0xe3e6e8, panel=0xe2e6ea, edge=0xb7bdc2, dark=0x59626a, base=0x4a4b4e, red=0x9c3f3b, white=0xb9a9a2, turf=0x5f9a4c, deck=0xb9b6ae)
    return [(rgb[k], np.array(v), 8. if k in ('seam', 'louvre') else 14. if k == 'truss' else 30.) for k, v in part.items() if v]


def esplanade(geom, z):
    """Two glass shells under hooded aluminium sunshades, each on a white ring carried by V-shaped legs."""
    g = shapely.simplify(shapely.buffer(shapely.buffer(geom, -8), 8), .3); ring, top = 9., 35.; part = {k: [] for k in ('glass', 'fin', 'white', 'lobby')}
    s = Shell(g, g.centroid.coords[0], lambda p: z + ring + (top - ring) * (1 - p ** 2.2) ** .6, spine=.5); N, M = 92, 20
    rho = [math.sin(math.pi / 2 * (1 - k / M)) ** .8 for k in range(M + 1)]; T = lambda i: 2 * math.pi * i / N
    for k in range(M):
        for i in range(0, N, 2): part['glass'] += _quad(s.at(rho[k], T(i), -.2), s.at(rho[k], T(i + 2), -.2), s.at(rho[k + 1], T(i + 2), -.2), s.at(rho[k + 1], T(i), -.2))
    for k in range(M - 1):                                                         # hoods in staggered rows, folded along the middle, open below
        for i in range(N):
            m = i + .5 * (k % 2); a, b, t = s.at(rho[k], T(m - .5)), s.at(rho[k], T(m + .5)), s.at(rho[k + 2], T(m), .15); n = s.out(max(rho[k], .1), T(m)); base = (a + b) / 2
            p = base + n * min(np.linalg.norm(b - a) * .6, 1.9) - (t - base) * .1; part['fin'] += [(t, a, p), (t, p, b)]
    for i in range(N): part['white'] += _beam(s.at(1, T(i)), s.at(1, T(i + 1)), 1.1)
    P = 26
    for i in range(P):
        a, b, m = 2 * math.pi * i / P, 2 * math.pi * (i + 1) / P, 2 * math.pi * (i + .5) / P; f = s.at(.95, m); f[2] = z - .5
        for q in (a, b): part['white'] += _beam(f, s.at(1, q, -.3), .7)
    part['lobby'] += _wall(shapely.buffer(g, -4.5), z - .5, z + ring + 2)
    return _parts(part, dict(glass=0x3f5a59, fin=0xb9b5a4, white=0xe9e8e2, lobby=0x4a5f66), dict(fin=5., white=8.))


def jewel(geom, z):
    """A flattened glass doughnut, 200 by 150 m, that dips in the middle to the opening where the waterfall drops."""
    g = shapely.simplify(shapely.buffer(shapely.buffer(max(shapely.get_parts(geom), key=shapely.area), -14), 14), .3); top, c0, hole = 37., .52, .07; part = {k: [] for k in ('g0', 'g1', 'g2', 'steel', 'ring', 'water')}
    def lift(p):
        if p > c0: return z + 2 + (top - 2) * max(1 - ((p - c0) / (1 - c0)) ** 2.3, 0) ** .55
        return z + top - 15 * ((c0 - p) / (c0 - hole)) ** 1.9
    s = Shell(g, g.centroid.coords[0], lift); N = 84; u = np.linspace(0, 1, 23); rho = 1 - (1 - hole) * u ** 1.12; T = lambda i: 2 * math.pi * i / N; rng = np.random.default_rng(8)
    def strip(a, b, w):
        """A flat steel bar lying on the glass."""
        d = b - a; e = np.cross(d, s.out(.5, 0) if abs(d[2]) < 1e-6 else np.cross(np.cross(d, [0, 0, 1.]), d)); e = e / max(np.linalg.norm(e), 1e-9) * w / 2; return _quad(a - e, b - e, b + e, a + e)
    for k in range(len(rho) - 1):
        n = N if rho[k] > .3 else N // 2 if rho[k] > .14 else N // 4; f = N // n; sh = f * .5 * (k % 2); sh1 = f * .5 * ((k + 1) % 2)
        for i in range(0, N, f):                                                   # rows of triangles, each row shifted by half
            a, b = s.at(rho[k], T(i + sh)), s.at(rho[k], T(i + f + sh)); o = sh1 if sh1 else f; c, d = s.at(rho[k + 1], T(i + (f * .5 if not k % 2 else f))), s.at(rho[k + 1], T(i + (f * 1.5 if not k % 2 else 2 * f)))
            for t in ((a, b, c), (b, d, c)): part[f'g{rng.integers(3)}'].append(t)
            up = np.array([0, 0, .12])
            for p, q in ((a, b), (a, c), (b, c)): part['steel'] += strip(p + up, q + up, .42)
    for i in range(24): part['ring'] += _beam(s.at(hole, 2 * math.pi * i / 24), s.at(hole, 2 * math.pi * (i + 1) / 24), 1.3)
    for i in range(N): part['ring'] += _beam(s.at(1, T(i), -.6), s.at(1, T(i + 1), -.6), 1.8)
    eye = shapely.Polygon([s.at(hole, 2 * math.pi * i / 24)[:2] for i in range(24)]); part['water'] += _cap(eye, s.lift(hole) - .8); part['ring'] += _wall(g, z - 1.5, z + 2)
    return _parts(part, dict(g0=0x7894a1, g1=0x88a3ae, g2=0x6c8997, steel=0xe6eaeb, ring=0xdfe2e2, water=0xd6eef4), dict(steel=4.))


def conservatory(high, west, first, last):
    """A glasshouse of dark glass hung under white arches, which fan out from its landward side and stand clear of the glass."""
    def model(geom, z):
        g = shapely.simplify(shapely.buffer(shapely.buffer(max(shapely.get_parts(geom), key=shapely.area), -6), 6), .3); c = np.array(g.centroid.coords[0]); q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
        e = q[1] - q[0] if np.hypot(*(q[1] - q[0])) > np.hypot(*(q[2] - q[1])) else q[2] - q[1]; L = np.hypot(*e); e = e / L * (1 if e[0] > 0 else -1); n = np.array([-e[1], e[0]])      # e points east, n to the bay
        s = Shell(g, c + e * L * west + n * 3, lambda p: z + high * max(1 - p ** 1.9, 0) ** .72); part = {k: [] for k in ('g0', 'g1', 'bar', 'rib')}; N, M = 72, 14; rho = np.linspace(0, 1, M + 1) ** .8; T = lambda i: 2 * math.pi * i / N; turn = math.atan2(e[1], e[0])
        for k in range(M):
            for i in range(N):
                a, b, c1, d = s.at(rho[k], T(i)), s.at(rho[k + 1], T(i)), s.at(rho[k + 1], T(i + 1)), s.at(rho[k], T(i + 1)); part['g0' if (i + k) % 2 else 'g1'] += _quad(a, b, c1, d)
        own = Shell(g, c, s.lift); R = 17
        for i in range(R):
            t = i / (R - 1); near, far = [math.radians(a + (b - a) * t) + turn for a, b in (first, last)]
            a, b = own.at(1, near)[:2], own.at(1, far)[:2]; K = 26; pts = []
            for k in range(K + 1):
                u = k / K; x, y = a + (b - a) * u; p = s.over(x, y); pts.append(p + np.array([0, 0, 1]) * (1. + 3.2 * math.sin(math.pi * u) ** .7) + np.r_[(b - a) / np.hypot(*(b - a)) * 2.2 * max(u - .75, 0) * 4, 0])
            for p, q in zip(pts[:-1], pts[1:]): part['rib'] += _beam(p, q, 1.25)
            for k in range(3, K, 4): part['bar'] += _beam(pts[k], s.over(*pts[k][:2]), .3)
        return _parts(part, dict(g0=0x587f8a, g1=0x4b727e, bar=0xdfe4e4, rib=0xf1f2f0), dict(bar=3., rib=12.))
    return model


# --- Marina Bay Sands
SANDS = {'w116801004': 52., 'w172307472': 50., 'w172307471': 42.}      # depth of each tower at the ground: the garden side sweeps outwards


def sands(depth):
    """Two slabs 15 m thick. The bay side is a sheer glass wall; the garden side curves in to meet it, with a white ledge at every floor."""
    def model(geom, z):
        q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]; k = min(range(4), key=lambda i: (q[i] + q[(i + 1) % 4])[0] if np.hypot(*(q[(i + 1) % 4] - q[i])) > 0 else 1e9); a, b = q[k], q[(k + 1) % 4]
        if a[1] > b[1]: a, b = b, a
        d = (b - a) / np.hypot(*(b - a)); o = np.array([d[1], -d[0]]); H, top, th, F = 193., 31., 15., 55; fh = H / F      # a to b runs north along the bay side; o points to the gardens
        w = lambda h: top + (depth - top) * max(1 - h / 150., 0) ** 2; inner = lambda h: w(h) - th; P = lambda s, u, h: (*(a + d * s + o * u), z + h); L = np.hypot(*(b - a))
        part = {k: [] for k in ('end', 'ledge', 'fin', 'atrium', 'roof')}; seg, lo, hi = [], [], []
        def wall(s0, u0, s1, u1, h0, h1): seg.append([*(a + d * s0 + o * u0), *(a + d * s1 + o * u1)]); lo.append(z + h0); hi.append(z + h1)
        wall(L, 0, 0, 0, -1, H)                                                    # bay side
        for s in np.arange(4.3, L - 1, 4.3): part['fin'] += _quad(P(s, 0, 3), P(s, -.45, 3), P(s, -.45, H), P(s, 0, H))
        for f in range(F):
            h0, h1 = f * fh, (f + 1) * fh; u = w(h0); wall(.8, u - 1.3, L - .8, u - 1.3, h0 - (f == 0), h1 + .3)
            part['ledge'] += _quad(P(0, u, h0 + .2), P(L, u, h0 + .2), P(L, u, h0 + 1.6), P(0, u, h0 + 1.6)) + _quad(P(0, u - 1.4, h0 + .2), P(L, u - 1.4, h0 + .2), P(L, u, h0 + .2), P(0, u, h0 + .2))
        hs = np.r_[np.linspace(0, 150, 16), H]
        for h0, h1 in zip(hs[:-1], hs[1:]):
            for s in np.linspace(0, L, 13): part['fin'] += _quad(P(s, w(h0) - 1.4, h0), P(s, w(h0), h0), P(s, w(h1), h1), P(s, w(h1) - 1.4, h1))
            for s, e in ((0, 1), (L, -1)):
                part['end'] += _quad(P(s, 0, h0), P(s, th, h0), P(s, th, h1), P(s, 0, h1)) + _quad(P(s, max(inner(h0), th), h0), P(s, w(h0), h0), P(s, w(h1), h1), P(s, max(inner(h1), th), h1))
                if inner(h0) > th + .5:                                            # the atrium between the slabs is glazed, well back from the ends
                    part['atrium'] += _quad(P(s + e * 5, th, h0), P(s + e * 5, inner(h0), h0), P(s + e * 5, inner(h1), h1), P(s + e * 5, th, h1))
                    part['end'] += _quad(P(s, th, h0), P(s + e * 5, th, h0), P(s + e * 5, th, h1), P(s, th, h1)) + _quad(P(s, inner(h0), h0), P(s + e * 5, inner(h0), h0), P(s + e * 5, inner(h1), h1), P(s, inner(h1), h1))
        part['roof'] += _quad(P(0, 0, H), P(L, 0, H), P(L, top, H), P(0, top, H))
        return [Walls(0x4f6f82, np.array(seg), np.array(lo), np.array(hi), F)] + _parts(part, dict(end=0xdfe1e0, ledge=0xdad9d3, fin=0xcfd2d2, atrium=0x4b5d68, roof=0xb9b9b4), dict(ledge=5., fin=3.))
    return model


def skypark(geom, z):
    """The 340 m deck across the three towers: a pale hull like a ship's, with a pool along the bay side and gardens along the other."""
    g = shapely.simplify(geom, .3); q = shapely.get_coordinates(shapely.segmentize(g.exterior, 6))[:-1]; ys = np.linspace(g.bounds[1] + 19, g.bounds[3] - 19, 24); mid = []
    for y in ys: x0, _, x1, _ = shapely.intersection(g, shapely.box(g.bounds[0] - 9, y - .1, g.bounds[2] + 9, y + .1)).bounds; mid.append(((x0 + x1) / 2, y))
    line = shapely.LineString(mid); near = np.array([line.interpolate(line.project(shapely.Point(p))).coords[0] for p in q]); part = {k: [] for k in ('hull', 'deck', 'rim', 'pool', 'lawn', 'tree', 'hut', 'glass')}
    levels = [(0., 204.2), (0., 201.5), (.08, 199.), (.26, 196.4), (.55, 194.4), (.98, 193.2)]; ring = lambda f, h: np.c_[q + (near - q) * f, np.full(len(q), z + h)]; n = len(q)
    for (f0, h0), (f1, h1) in zip(levels[:-1], levels[1:]):
        A, B = ring(f0, h0), ring(f1, h1)
        for i in range(n): j = (i + 1) % n; part['rim' if f1 == 0 else 'hull'] += _quad(B[i], B[j], A[j], A[i])
    deck = 203.; part['deck'] += _cap(g, z + deck); D = line.length; at = lambda s: (np.array(line.interpolate(s).coords[0]), np.array(line.interpolate(min(s + 1, D)).coords[0]) - np.array(line.interpolate(min(s, D - 1)).coords[0]))
    def spot(s, u): c, t = at(s); t = t / np.hypot(*t); return c + np.array([t[1], -t[0]]) * u                  # u is metres towards the gardens
    def band(s0, s1, u0, u1): S = np.linspace(s0, s1, 14); return shapely.Polygon([spot(s, u0) for s in S] + [spot(s, u1) for s in S[::-1]])
    part['pool'] += _cap(band(.2 * D, .68 * D, -16.5, -9.5), z + deck + .5); part['hut'] += _wall(band(.2 * D, .68 * D, -16.9, -9.1), z + deck, z + deck + .5)
    part['lawn'] += _cap(band(.1 * D, .74 * D, 6, 15), z + deck + .15)
    for s0, s1, u0, u1, h in ((.03, .1, -8, 9, 4.6), (.31, .37, -5, 6, 4.2), (.55, .61, -5, 6, 4.2), (.73, .79, -9, 8, 4.8)):
        b = band(s0 * D, s1 * D, u0, u1); part['glass'] += _wall(b, z + deck, z + deck + h - .7); part['hut'] += _solid(shapely.buffer(b, 1.2, join_style='mitre'), z + deck + h - .7, z + deck + h)
    rng = np.random.default_rng(5)
    for s in np.arange(.08 * D, .74 * D, 5.2):
        for u in ((8, 13.) if rng.random() > .35 else (11.,)):
            x, y = spot(s + rng.uniform(-1.5, 1.5), u + rng.uniform(-1, 1)); r = rng.uniform(1.9, 3.); part['tree'] += _lathe(x, y, [(.2, 0), (.2, 2.), (r, 3.), (r * .8, 4.8), (0, 5.8)], z + deck, 6)
    return _parts(part, dict(hull=0xd9dbda, deck=0xc6beb0, rim=0xe9eae8, pool=0x57bcd8, lawn=0x86a862, tree=0x5c8444, hut=0xe5e3dd, glass=0x5b7380), dict(tree=8.))


def lau_pa_sat(geom, z):
    """1894 market hall: a ring of tiled roof on an octagon, eight gabled wings running in to a raised lantern, a gabled porch on each side, and a clock tower."""
    v = shapely.get_coordinates(shapely.geometry.polygon.orient(shapely.simplify(max(shapely.get_parts(geom), key=shapely.area), 1.)))[:-1]; c = v.mean(0); n = len(v); part = {k: [] for k in ('tile', 'ridge', 'sky', 'white', 'iron', 'wall', 'fan', 'clock', 'dark')}
    R = lambda f, h: [(*(c + (p - c) * f), z + h) for p in v]; eave, ridge, low = 4.6, 9.8, 6.4
    outer, crown, inner = R(1.04, eave), R(.77, ridge), R(.58, low)
    for i in range(n):
        j = (i + 1) % n; part['tile'] += _quad(outer[i], outer[j], crown[j], crown[i]) + _quad(crown[i], crown[j], inner[j], inner[i]); part['ridge'] += _beam(crown[i], crown[j], .55); part['white'] += _beam(outer[i], outer[j], .35)
        a, b = v[i], v[j]; m = (a + b) / 2 - c; L = np.hypot(*m); d = m / L; s = np.array([-d[1], d[0]]); X = lambda r, u, h: (*(c + d * r + s * u), z + h)
        r0, r1, w = 9., L * .77, 5.2                                               # wing from the lantern to the ring
        for e in (-1, 1): part['tile'] += _quad(X(r0, 0, ridge), X(r1, 0, ridge), X(r1, e * w, low), X(r0, e * w, low))
        part['ridge'] += _beam(X(r0, 0, ridge), X(r1, 0, ridge), .55)
        r2, w2, h2 = L * 1.12, 6., ridge - .7                                      # porch
        for e in (-1, 1): part['tile'] += _quad(X(r1, 0, h2), X(r2, 0, h2), X(r2, e * w2, eave + .3), X(r1, e * w2, eave + .3)); part['white'] += _beam(X(r2, 0, h2), X(r2, e * w2, eave + .3), .45); part['iron'] += _post(c + d * (r2 - .6) + s * e * (w2 - .8), .22, z, z + eave + .4)
        part['ridge'] += _beam(X(r1, 0, h2), X(r2, 0, h2), .4); f = r2 - .5; part['fan'].append((X(f, -w2 + .5, eave + .3), X(f, w2 - .5, eave + .3), X(f, 0, h2 - .3)))
        for k in range(1, 8): t = math.pi * k / 8; g = 3.4; part['white'] += _beam(X(f + .1, 0, eave + .4), X(f + .1, g * math.cos(t), eave + .4 + g * .95 * math.sin(t)), .14)
        for k in range(1, 9): part['iron'] += _post(c + (a + (b - a) * k / 9 - c) * 1.0, .18, z, z + eave + .3, 6)
    hub = shapely.Polygon([p[:2] for p in R(.6, 0)]); part['sky'] += _cap(hub, z + low - .3); hall = shapely.Polygon([p[:2] for p in R(.9, 0)]); part['wall'] += _wall(hall, z - .5, z + eave + 1.4); part['dark'] += _wall(shapely.buffer(hall, .05), z + .9, z + 3.2)
    ring = lambda r, h: [(*(c + (p - c) / np.hypot(*(p - c)) * r), z + h) for p in v]; A, B, C, D = ring(9.4, low - .5), ring(9.4, 12.2), ring(10.4, 12.), ring(3.4, 15.6)
    for i in range(n): j = (i + 1) % n; part['white'] += _quad(A[i], A[j], B[j], B[i]); part['tile'] += _quad(C[i], C[j], D[j], D[i]); part['ridge'] += _beam(C[i], C[j], .3)
    sq = lambda r: shapely.Polygon([c + r * np.array([math.cos(t), math.sin(t)]) for t in (np.arange(4) + .5) * math.pi / 2 + math.radians(20)])
    for r, h0, h1 in ((4.6, 14.4, 16.), (3.5, 16., 21.4), (4.1, 21.4, 21.9), (2.7, 21.9, 25.), (3.2, 25., 25.4)): part['white'] += _solid(sq(r), z + h0, z + h1)
    for a, b in _edges(sq(3.5)):
        o = np.array([(b - a)[1], -(b - a)[0]]) / np.hypot(*(b - a)) * .08
        for u in (.2, .55): p, q = a + (b - a) * u + o, a + (b - a) * (u + .25) + o; part['dark'] += _quad((*p, z + 16.8), (*q, z + 16.8), (*q, z + 20.4), (*p, z + 20.4))
    for a, b in _edges(sq(2.7)):
        t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]]) * .1; m = (a + b) / 2 + o; ring_ = [(*(m + t * 1.25 * math.cos(k * math.pi / 8)), z + 23.5 + 1.25 * math.sin(k * math.pi / 8)) for k in range(17)]; part['clock'] += [((*m, z + 23.5), p, q) for p, q in zip(ring_[:-1], ring_[1:])]
    part['white'] += _lathe(*c, [(2.3, 0), (2., 1.1), (1., 2.4), (.8, 3.), (.35, 3.6), (.12, 4.), (.12, 6.), (0, 6.1)], z + 25.4, 8)
    return _parts(part, dict(tile=0xbb7156, ridge=0xe9e6de, sky=0x8c9a9f, white=0xf0ede4, iron=0x3f5f4c, wall=0xe6dcc0, fan=0xb9b48f, clock=0x46525c, dark=0x5a5a4e), dict(ridge=8., white=6., iron=4., clock=4., dark=6.))


def _largest(geom, d): return max(shapely.get_parts(shapely.buffer(geom, d)), key=shapely.area)
#: OSM id: (model, published height, storeys, year opened)
MODELS = {'w182827369': (dome, 82.5, 0, 2014), 'w256163011': (esplanade, 35., 0, 2002), 'w256163012': (esplanade, 35., 0, 2002), 'w744520551': (jewel, 37., 10, 2019),
          'w171142595': (conservatory(38., .1, (-8, -78), (28, 206)), 38., 0, 2012), 'w171142597': (conservatory(58., .1, (-20, -92), (22, 196)), 58., 0, 2012), 'w45098520': (lau_pa_sat, 29., 1, 1894),
          'w116800998': (skypark, 207., 57, 2010), **{k: (sands(d), 193., 55, 2010) for k, d in SANDS.items()}}
RAISED = {'w116800998': 193.}                                   # stands on the towers
PIECES = {'w182827369': 12., 'w45098520': 0.}                   # drop mapped pieces inside the outline that start at this height or above
CORES = {'w182827369': lambda g: _largest(g, -.3), 'w256163011': lambda g: _largest(g, -4.5), 'w256163012': lambda g: _largest(g, -4.5), 'w744520551': lambda g: _largest(g, -.5), 'w171142595': lambda g: _largest(g, -.5), 'w171142597': lambda g: _largest(g, -.5), 'w45098520': lambda g: _largest(g, -4), **{k: (lambda g: _largest(g, -1.)) for k in SANDS}}
