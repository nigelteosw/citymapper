"""Parts for modelling churches, mosques, temples and synagogues. A Site turns a mapped outline into a frame that faces its front, and each method adds
one part: a nave, a tower, a tiled temple roof, a gopuram. places.py says which parts each building gets.
Positions are fractions of the outline: x from -1 (left, as seen from the street) to 1, y from -1 (back) to 1 (front). Sizes and heights are metres."""
import math
import numpy as np
import shapely
from scipy.spatial import Delaunay
from models.shapes import _beam, _cap, _edges, _lathe, _quad, _solid, _wall

WHITE, CREAM, GOLD, GLASS, DARK, TILE, GREEN, BRICK = 0xefede6, 0xe8dfc6, 0xcaa03c, 0x4a5d69, 0x3f4247, 0xb5654a, 0x4f7f66, 0x9c5a48
FIGURES = (0xd98f7a, 0x7fb0a4, 0xe0bf6a, 0x7d94bb, 0xe6dccb, 0xc9786f, 0x8fb37a)
ONION = [(.78, 0), (.93, .12), (1., .3), (.97, .48), (.82, .66), (.55, .82), (.25, .94), (.08, 1.04), (0, 1.12)]
ROUND = [(1., 0), (.97, .22), (.87, .48), (.7, .7), (.48, .87), (.22, .97), (0, 1.)]


class Site:
    def __init__(s, geom, z, front, seed=0, exact=False):
        s.geom = max(shapely.get_parts(shapely.make_valid(geom)), key=shapely.area); s.z = z; s.part = {}; s.walls = []; s.solid = []; s.rng = np.random.default_rng(seed)
        a = math.radians(front); f = np.array([math.sin(a), math.cos(a)]); q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(s.geom))[:4]
        e = max((q[1] - q[0], q[2] - q[1], q[0] - q[1], q[1] - q[2]), key=lambda v: v @ f / np.hypot(*v)); s.f = f if exact else e / np.hypot(*e); s.r = np.array([-s.f[1], s.f[0]])       # snapped to the outline; r points right, seen from the street
        v = shapely.get_coordinates(s.geom); lo = [(v @ d).min() for d in (s.r, s.f)]; hi = [(v @ d).max() for d in (s.r, s.f)]; s.c = s.r * (lo[0] + hi[0]) / 2 + s.f * (lo[1] + hi[1]) / 2; s.A = (hi[0] - lo[0]) / 2; s.D = (hi[1] - lo[1]) / 2

    # --- basics
    def add(s, rgb, tris, fine=30.):
        if tris: s.part.setdefault((rgb, fine), []).extend(tris)
    def at(s, x, y, dx=0., dy=0.): return s.c + s.r * (x * s.A + dx) + s.f * (y * s.D + dy)
    def P(s, p, u, v, h): return (*(p + s.r * u + s.f * v), s.z + h)                         # u right, v towards the street
    def rect(s, x0, x1, y0, y1, grow=0.): return shapely.Polygon([s.at(x0, y0, -grow, -grow), s.at(x1, y0, grow, -grow), s.at(x1, y1, grow, grow), s.at(x0, y1, -grow, grow)])
    def square(s, x, y, w, d=None, dx=0., dy=0.): c = s.at(x, y, dx, dy); d = d or w; return shapely.Polygon([c + s.r * u * w / 2 + s.f * v * d / 2 for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    def fit(s, inset): g = shapely.buffer(s.geom, -inset, join_style='mitre'); return max(shapely.get_parts(g), key=shapely.area) if g.area > 1 else s.geom
    def box(s, poly, h0, h1, rgb, top=None, fine=30.):
        if h0 <= 0 and h1 >= 4.4: s.solid.append(poly)
        s.add(rgb, _wall(poly, s.z + h0, s.z + h1), fine); s.add(top or rgb, _cap(poly, s.z + h1), fine)
    def lit(s, poly, h0, h1, rgb, floors, roof=0xb8b6b0):
        """Plain walls on which the renderer draws windows, lit at night."""
        s.solid += [poly] * (h0 <= 0 and h1 >= 4.4); e = [(*a, *b) for a, b in _edges(poly)]; s.walls.append((rgb, np.array(e), np.full(len(e), s.z + h0), np.full(len(e), s.z + h1), floors)); s.add(roof, _cap(poly, s.z + h1 - .3))
    def windows(s, poly, h0, h1, wide, gap, rgb=GLASS, kind='arch', skip=3.5, trim=None):
        """A row of openings along every wall long enough: 'arch', 'lancet' or 'square' heads."""
        for a, b in _edges(shapely.simplify(poly, .2)):
            L = np.hypot(*(b - a)); n = int((L - gap * .6) // (wide + gap))
            if L < skip or n < 1: continue
            t = (b - a) / L; o = np.array([t[1], -t[0]]) * .09
            for i in range(n):
                m = a + t * (i + .5) * L / n + o
                for g, col, k in (((.22, trim, .5),) if trim else ()) + ((0., rgb, 1.),):
                    w = wide / 2 + g; p = lambda u, h: (*(m + t * u + o * k), s.z + h); s.add(col, s._opening(p, w, h0 - g, h1 + g, kind), 4.)
    def _opening(s, p, w, h0, h1, kind):
        if kind == 'square': return _quad(p(-w, h0), p(w, h0), p(w, h1), p(-w, h1))
        spring = h1 - w * (1. if kind == 'arch' else 1.6); spring = max(spring, h0 + .2)
        pts = [(w * math.cos(k * math.pi / 6), spring + (h1 - spring) * math.sin(k * math.pi / 6)) for k in range(7)] if kind == 'arch' else [(w, spring), (w * .62, spring + (h1 - spring) * .62), (0, h1), (-w * .62, spring + (h1 - spring) * .62), (-w, spring)]
        return _quad(p(-w, h0), p(w, h0), p(w, spring), p(-w, spring)) + [(p(0, spring), p(*a), p(*b)) for a, b in zip(pts[:-1], pts[1:])]
    def face(s, x, y, u, h0, h1, wide, rgb=GLASS, kind='square', out=.15, back=False, fine=6., dy=0.):
        """One opening or panel on a wall that looks to the street."""
        c = s.at(x, y, 0, dy); s.add(rgb, s._opening(lambda a, h: s.P(c, u + a, -out if back else out, h), wide / 2, h0, h1, kind), fine)
    def disc(s, x, y, h, r, rgb=GLASS, out=.18, dx=0., dy=0.):
        c = s.at(x, y, dx, dy); s.add(rgb, [(s.P(c, 0, out, h), s.P(c, r * math.cos(a), out, h + r * math.sin(a)), s.P(c, r * math.cos(a + .524), out, h + r * math.sin(a + .524))) for a in np.arange(12) * .5236], 5.)
    def cross(s, x, y, h, size, rgb=WHITE, thick=None, dx=0., dy=0.):
        """A cross facing the street, standing on height h."""
        c = s.at(x, y, dx, dy); t = thick or size * .09; s.add(rgb, _beam(s.P(c, 0, 0, h), s.P(c, 0, 0, h + size), t) + _beam(s.P(c, -size * .3, 0, h + size * .68), s.P(c, size * .3, 0, h + size * .68), t), 8.)
    def crescent(s, c, h, size=1.6, rgb=GOLD):
        s.add(rgb, _beam(s.P(c, 0, 0, h), s.P(c, 0, 0, h + size * .5), size * .08), 5.); a = np.linspace(-.9, math.pi + .9, 9) + math.pi; R = size * .32; m = h + size * .85
        s.add(rgb, [t for p, q in zip(a[:-1], a[1:]) for t in _beam(s.P(c, R * math.cos(p), 0, m + R * math.sin(p)), s.P(c, R * math.cos(q), 0, m + R * math.sin(q)), size * .1)], 5.)
    def lathe(s, c, prof, h, rgb, n=16, fine=30.): s.add(rgb, _lathe(c[0], c[1], prof, s.z + h, n), fine)

    # --- roofs
    def hip(s, poly, h, rise, rgb, over=.6, slope=.55, fascia=.35):
        """A pitched roof over any outline: height follows the distance from the eaves."""
        g = shapely.simplify(shapely.buffer(poly, over, join_style='mitre'), .15); d = 1.6; pts = [shapely.get_coordinates(shapely.segmentize(g, 2.))[:-1]]; most = rise / slope
        for k in range(1, 40):
            q = shapely.buffer(g, -d * k, join_style='mitre')
            if q.is_empty: break
            pts.append(shapely.get_coordinates(shapely.segmentize(shapely.simplify(q, .1), 2.6)))
            if d * k > most: break
        v = np.unique(np.round(np.concatenate(pts), 2), axis=0); f = Delaunay(v).simplices; f = f[shapely.contains_xy(shapely.buffer(g, .02), v[f].mean(1))]; b = g.boundary
        H = np.minimum(shapely.distance(shapely.points(v), b), most) * slope; s.add(rgb, [tuple((*v[i], s.z + h + H[i]) for i in t) for t in f]); s.add(rgb, _wall(g, s.z + h - fascia, s.z + h)); return H.max()
    def gable(s, x, y, w, d, h, rise, rgb, wall=None, along='y', over=.7, verge=None, dx=0., dy=0.):
        """Two slopes on a rectangle w wide and d deep. The ridge runs back from the street ('y') or along it ('x')."""
        c = s.at(x, y, dx, dy); W, L = (w, d) if along == 'y' else (d, w); Q = (lambda a, b, hh: s.P(c, a, b, hh)) if along == 'y' else (lambda a, b, hh: s.P(c, b, a, hh)); k = rise / (W / 2); e = W / 2 + over; lo = h - over * k; m = L / 2 + over
        for g in (-1, 1): s.add(rgb, _quad(Q(g * e, -m, lo), Q(g * e, m, lo), Q(0, m, h + rise), Q(0, -m, h + rise))); s.add(rgb, _quad(Q(g * e, -m, lo - .3), Q(g * e, m, lo - .3), Q(g * e, m, lo), Q(g * e, -m, lo)))
        if wall:
            for g in (-1, 1): s.add(wall, [(Q(-W / 2, g * L / 2, h), Q(W / 2, g * L / 2, h), Q(0, g * L / 2, h + rise))])
        if verge:
            for g in (-1, 1): s.add(verge, [t for a in (-1, 1) for t in _beam(Q(a * e, g * m, lo - .1), Q(0, g * m, h + rise), .45)], 10.)
    def skirt(s, w, d, c, h, rise, run, rgb, curl=0., trim=None):
        """A ring of concave tiles round a w by d box, with turned-up corners."""
        s._ring(w, d, w, d, c, h, rise, run, rgb, curl, trim)
    def swallow(s, x, y, w, d, h, rise, tile, ridge, wall=None, tip=1.4, dragons=True, dx=0., dy=0., over=1., fig=None):
        """A Hokkien or Teochew hall roof: hollow slopes, and a ridge that sweeps up into forked tips."""
        c = s.at(x, y, dx, dy); W, E = w / 2 + over, d / 2 + over; N, M = 8, 4; sag = lambda t: (1 - t) ** 1.4; lift = lambda u: tip * .35 * abs(u) ** 3; Q = lambda i, g, t: s.P(c, W * i, g * E * t, h + rise * sag(t) + lift(i) - over * .3 * t)
        us, ts = np.linspace(-1, 1, N + 1), np.linspace(0, 1, M + 1)
        for g in (-1, 1):
            for i in range(N):
                for k in range(M): s.add(tile, _quad(Q(us[i], g, ts[k]), Q(us[i + 1], g, ts[k]), Q(us[i + 1], g, ts[k + 1]), Q(us[i], g, ts[k + 1])))
                s.add(ridge, _beam(Q(us[i], g, 1.), Q(us[i + 1], g, 1.), .3), 8.)
            for e in (-1, 1):
                for k in range(M): s.add(ridge, _beam(Q(e, g, ts[k]), Q(e, g, ts[k + 1]), .5), 12.)
            if wall:
                for e in (-1, 1): X = lambda t, hh: s.P(c, e * w / 2, g * d / 2 * t, hh); s.add(wall, [t for k in range(M) for t in _quad(X(ts[k], h - .4), X(ts[k + 1], h - .4), X(ts[k + 1], h + rise * sag(ts[k + 1])), X(ts[k], h + rise * sag(ts[k])))])
        top = lambda u: s.P(c, W * u * 1.02, 0, h + rise + .35 + tip * abs(u) ** 3.2); uu = np.linspace(-1, 1, 13)
        for a, b in zip(uu[:-1], uu[1:]): s.add(ridge, _beam(top(a), top(b), .7), 14.)
        for e in (-1, 1): s.add(ridge, _beam(top(e), s.P(c, e * (W * 1.02 + .8), 0, h + rise + .35 + tip * 1.7), .32) + _beam(top(e), s.P(c, e * (W * 1.02 + .9), 0, h + rise + .2 + tip * 1.15), .32), 10.)
        if dragons:
            col = fig or FIGURES; b0 = h + rise + .7
            for e in (-1, 1):
                p = [(e * W * k, b0 + v) for k, v in ((.5, .1), (.42, .9), (.34, .35), (.25, 1.1), (.17, .8))]; s.add(col[1], [t for a, b in zip(p[:-1], p[1:]) for t in _beam(s.P(c, a[0], 0, a[1]), s.P(c, b[0], 0, b[1]), .3)], 6.)
            s.lathe(s.at(x, y, dx, dy), [(.1, 0), (.42, .4), (.1, .9), (.05, 1.5), (0, 1.6)], b0 - .2, col[5], 6, 6.)
    def hall(s, x, y, w, d, h, tile, ridge, wall, post=0x9e3b30, rise=None, tip=1.2, dx=0., dy=0., dragons=True, porch=True):
        """One Chinese temple hall: walls, a columned front and a swallowtail roof."""
        b = s.square(x, y, w, d, dx, dy); s.box(b, -1, h, wall); rise = rise or min(d * .32, 4.5)
        if porch:
            c = s.at(x, y, dx, dy); n = max(int(w // 4), 2)
            for i in range(n + 1): u = -w / 2 + .4 + (w - .8) * i / n; s.add(post, _beam(s.P(c, u, d / 2 + .5, 0), s.P(c, u, d / 2 + .5, h), .42), 5.)
            for i in range(n): u = -w / 2 + .4 + (w - .8) * (i + .5) / n; s.add(DARK if i % 2 != n // 2 % 2 else post, s._opening(lambda a, hh: s.P(c, u + a, d / 2 + .08, hh), (w / n) * .32, .1, h * .74, 'square'), 5.)
        s.swallow(x, y, w, d, h, rise, tile, ridge, wall, tip, dragons, dx, dy)
    def palace(s, x, y, w, d, h, tile, trim, wall, tiers=2, up=3.2, post=0x9e3b30, dx=0., dy=0., curl=1., run=2.2, tip=.8, dragons=False, shrink=.8):
        """A hall under stacked hip-and-gable roofs. Each tier is a band of wall and a ring of tiles; the last carries the ridge."""
        c = s.at(x, y, dx, dy); hh = 0.
        for k in range(tiers):
            b = s.square(x, y, w, d, dx, dy); top = hh + (h if k == 0 else up); s.box(b, hh - (k == 0), top + 1.2, wall)
            n = max(int(w // 4), 2)
            for i in range(n + 1): u = -w / 2 + .3 + (w - .6) * i / n; s.add(post, _beam(s.P(c, u, d / 2 + .12, hh), s.P(c, u, d / 2 + .12, top), .4), 6.)
            for i in range(n): u = -w / 2 + .3 + (w - .6) * (i + .5) / n; s.add(DARK, s._opening(lambda a, q: s.P(c, u + a, d / 2 + .09, q), w / n * .3, hh + (.1 if k == 0 else up * .3), top - (h * .25 if k == 0 else .4), 'square'), 6.)
            nw, nd = w * shrink, d * shrink
            if k == tiers - 1: nw, nd = w * .82, d * .62
            s._ring(nw, nd, w, d, c, top, 1.5, run, tile, curl, trim); hh = top + 1.4; w, d = nw, nd
        s.swallow(x, y, w, d, hh, max(d * .34, 1.2), tile, trim, wall, tip, dragons, dx, dy, over=.35); return hh + d * .34
    def _ring(s, w0, d0, w1, d1, c, h, rise, run, rgb, curl, trim):
        n = 6; U = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        for k in range(4):
            a, b = np.array(U[k], float), np.array(U[(k + 1) % 4], float); q = lambda i, t: ((lambda p, e: (p[0] * (w0 / 2 + (w1 / 2 + run - w0 / 2) * t), p[1] * (d0 / 2 + (d1 / 2 + run - d0 / 2) * t), h + rise * (1 - t) ** 1.5 + curl * e ** 3 * t * t))(a + (b - a) * i / n, abs(2 * i / n - 1)))
            for t0, t1 in ((0, .5), (.5, 1)):
                for i in range(n): s.add(rgb, _quad(*[s.P(c, *q(*v)) for v in ((i, t0), (i + 1, t0), (i + 1, t1), (i, t1))]))
            if trim: s.add(trim, _beam(s.P(c, *q(0, 0)), s.P(c, *q(0, .5)), .3) + _beam(s.P(c, *q(0, .5)), s.P(c, *q(0, 1)), .3), 10.)
            if trim: s.add(trim, [t for i in range(n) for t in _beam(s.P(c, *q(i, 1)), s.P(c, *q(i + 1, 1)), .24)], 8.)
    def pagoda(s, x, y, r, tiers, up, tile, wall, trim=WHITE, n=8, shrink=.93, tip=5., dx=0., dy=0.):
        c = s.at(x, y, dx, dy); h = 0.
        for k in range(tiers):
            s.lathe(c, [(r, -1 if k == 0 else 0), (r, up)], h, wall, n); s.lathe(c, [(r + 1.5, up - .75), (r + 1.55, up - .6), (r + .6, up - .1), (r * shrink, up + .35)], h, tile, n)
            for i in range(n): a = 2 * math.pi * (i + .5) / n; d = np.array([math.cos(a), math.sin(a)]); t = np.array([-d[1], d[0]]); m = c + d * (r * math.cos(math.pi / n) + .06); w = r * .22; s.add(DARK, _quad((*(m - t * w), s.z + h + .3), (*(m + t * w), s.z + h + .3), (*(m + t * w), s.z + h + up * .62), (*(m - t * w), s.z + h + up * .62)), 5.)
            for i in range(n): a = 2 * math.pi * i / n; d = np.array([math.cos(a), math.sin(a)]); s.add(trim, _beam((*(c + d * (r + .5)), s.z + h + up - .1), (*(c + d * (r + 1.9)), s.z + h + up - .35), .22), 6.)
            h += up; r *= shrink
        s.lathe(c, [(r + .6, -.3), (r * .5, 1.2), (.5, 2.2), (.5, 2.6), (.75, 3.), (.3, 3.4), (.45, 3.8), (.15, 4.2), (0, 2.2 + tip)], h, tile, n); return h + 2.2 + tip

    # --- towers and domes
    def tower(s, x, y, w, stages, rgb, top=None, n=4, band=None, win='arch', glass=DARK, dx=0., dy=0., base=-1.):
        """Stages are (height reached, width as a share of w). top is (kind, height, colour)."""
        c = s.at(x, y, dx, dy); h = base; turn = math.pi / 4 if n == 4 else math.pi / n; k0 = 1 / math.cos(math.pi / n) / 2; ring = lambda ww: shapely.Polygon([c + ww * k0 * (s.r * math.cos(turn + 2 * math.pi * i / n) + s.f * math.sin(turn + 2 * math.pi * i / n)) for i in range(n)])
        for h1, k in stages:
            p = ring(w * k); s.box(p, h, h1, rgb)
            if band: s.box(ring(w * k + .7), h1 - .5, h1, band, fine=14.)
            if win and h1 - max(h, 0) > 2.5:
                H = min(h1 - max(h, 0) - 1.2, 5.); m = 1.; side = w * k * (1. if n == 4 else math.tan(math.pi / n)); ww = min(side * .34, 2.2)
                s.windows(p, h1 - .8 - H, h1 - .9, ww, max(side - ww - .3, .5), glass, win, skip=side * .8)
            h = h1
        W = w * stages[-1][1]
        if top: s.top(c, h, W, *top, n=n)
        return h
    def top(s, c, h, W, kind, H, rgb, fin=None, n=4):
        t = math.pi / 4 if n == 4 else math.pi / n; k0 = 1 / math.cos(math.pi / n) / 2; ring = lambda r, hh: [s.P(c, r * k0 * math.cos(t + 2 * math.pi * i / n), r * k0 * math.sin(t + 2 * math.pi * i / n), h + hh) for i in range(n)]
        def stack(p):
            for (r0, h0), (r1, h1) in zip(p[:-1], p[1:]):
                a, b = ring(r0, h0), ring(r1, h1); s.add(rgb, [q for i in range(n) for q in _quad(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])])
        if kind == 'spire': stack([(W * 1.04, 0), (0, H)])
        elif kind == 'octspire': s.lathe(c, [(W * .5, 0), (W * .36, H * .3), (0, H)], h, rgb, 8)
        elif kind == 'pyramid': stack([(W + 1.2, -.3), (W + 1.2, 0), (0, H)])
        elif kind == 'flared': stack([(W + 1.8, 0), (W * .55, H * .45), (0, H)])
        elif kind == 'slab': stack([(W + 1.6, 0), (W + 1.6, H), (0, H)])
        elif kind == 'onion': s.lathe(c, [(r * W * .56, q * H) for r, q in ONION], h, rgb, 16)
        elif kind == 'dome': s.lathe(c, [(r * W * .5, q * H) for r, q in ROUND], h, rgb, 16)
        elif kind == 'lantern':                                                     # open belfry under a small dome
            for i in range(8): a = i * math.pi / 4; s.add(WHITE, _beam(s.P(c, W * .36 * math.cos(a), W * .36 * math.sin(a), 0 + h), s.P(c, W * .36 * math.cos(a), W * .36 * math.sin(a), h + H * .55), W * .09), 8.)
            s.lathe(c, [(W * .46, H * .53), (W * .46, H * .6)] + [(r * W * .4, H * (.6 + .4 * q)) for r, q in ROUND], h, rgb, 12)
        elif kind == 'pagoda':
            for k in range(2): s.skirt(W * (.8 - .25 * k), W * (.8 - .25 * k), c, h + H * .42 * k, H * .3, W * .2 + 1.3 - .3 * k, rgb, .5, WHITE); s.box(shapely.Point(c).buffer(W * (.38 - .1 * k), quad_segs=1), h + H * .2 + H * .42 * k, h + H * .5 + H * .42 * k, WHITE)
            s.lathe(c, [(W * .5, H * .84), (0, H * 1.15)], h, rgb, 4)
        if fin == 'cross': q = h + H * (.98 if kind != 'pagoda' else 1.1); z = max(W * .3, 1.8); s.add(WHITE, _beam(s.P(c, 0, 0, q), s.P(c, 0, 0, q + z), .2) + _beam(s.P(c, -z * .3, 0, q + z * .66), s.P(c, z * .3, 0, q + z * .66), .2), 8.)
        if fin == 'moon': s.crescent(c, h + H * (1.08 if kind == 'onion' else .98), max(W * .3, 1.5))
    def minaret(s, x, y, w, h, rgb, top=('onion', 4., GOLD), n=8, band=None, balcony=.8, gallery=3.6, taper=1., dx=0., dy=0.):
        """A shaft, a balcony, an open gallery and a cap with a crescent."""
        c = s.at(x, y, dx, dy); r = w / 2; b = h * balcony; s.lathe(c, [(r, -1), (r * taper, b)], 0, rgb, n if n > 4 else 4, 30.) if n > 4 else s.tower(x, y, w, [(b, 1.)], rgb, None, 4, None, None, dx=dx, dy=dy)
        q = r * taper; k = 1.2 if n == 4 else 1.; s.lathe(c, [(q * k, -.9), (q * k + .9, 0), (q * k + .9, .9), (q * k + .7, .9), (q * k + .7, .1), (0, .1)], b, band or rgb, 24 if n > 8 else 8) if n > 4 else s.box(s.square(x, y, w + 1.8, None, dx, dy), b - .5, b + .9, band or rgb)
        ww = w * taper * .72; s.lathe(c, [(ww * .33, 0), (ww * .33, h - b)], b, DARK, 8)
        for i in range(8 if n > 4 else 4): a = (i + .5) * 2 * math.pi / (8 if n > 4 else 4); R = ww * (.5 if n > 4 else .66); s.add(rgb, _beam(s.P(c, R * math.cos(a), R * math.sin(a), b), s.P(c, R * math.cos(a), R * math.sin(a), h), .4), 8.)
        s.lathe(c, [(0, -.5), (ww * .5 + .7, -.5), (ww * .5 + .7, 0), (0, 0)], h, band or rgb, 8) if n > 4 else s.box(s.square(x, y, ww + 1., None, dx, dy), h - .5, h, band or rgb); s.top(c, h, ww + .4, *top, 'moon', n=n if n in (4, 8) else 8)
    def dome(s, x, y, r, h, rgb=GOLD, kind='onion', drum=0., wall=WHITE, H=None, moon=True, dx=0., dy=0., n=20):
        c = s.at(x, y, dx, dy); H = H or r * (1.35 if kind == 'onion' else .85); k = .8 if kind == 'onion' else 1.02
        if drum:
            s.lathe(c, [(r * k, 0), (r * k, drum - .3), (r * k + .35, drum - .3), (r * k + .35, drum), (0, drum)], h, wall, n); m = 12
            for i in range(m): a = 2 * math.pi * (i + .5) / m; d = np.array([math.cos(a), math.sin(a)]); t = np.array([-d[1], d[0]]); q = c + d * (r * k + .04); w = r * k * .14; s.add(DARK, _quad((*(q - t * w), s.z + h + drum * .25), (*(q + t * w), s.z + h + drum * .25), (*(q + t * w), s.z + h + drum * .75), (*(q - t * w), s.z + h + drum * .75)), 5.)
        s.lathe(c, [(a * r, b * H) for a, b in (ONION if kind == 'onion' else ROUND)], h + drum, rgb, n)
        if moon: s.crescent(c, h + drum + H * (1.08 if kind == 'onion' else .98), max(r * .45, 1.4))
    def pinnacles(s, poly, h, H, rgb, step=6., w=.8, moon=False):
        for p in shapely.get_coordinates(shapely.line_interpolate_point(poly.exterior, np.arange(0, poly.exterior.length - step * .4, poly.exterior.length / max(round(poly.exterior.length / step), 3)))): s.lathe(p, [(w * .5, 0), (w * .5, H * .4), (w * .75, H * .42), (w * .4, H * .55), (0, H)], h, rgb, 6, 8.)
    def parapet(s, poly, h, rgb, H=.9, merlon=0.):
        s.add(rgb, _wall(poly, s.z + h - .4, s.z + h + H), 14.)
        if merlon:
            for a, b in _edges(shapely.simplify(poly, .2)):
                L = np.hypot(*(b - a)); n = int(L // merlon); t = (b - a) / L
                for i in range(n): p, q = a + t * L * (i + .15) / n, a + t * L * (i + .85) / n; m = (p + q) / 2; s.add(rgb, _quad((*p, s.z + h + H), (*q, s.z + h + H), (*(m + (q - m) * .5), s.z + h + H + .7), (*(m + (p - m) * .5), s.z + h + H + .7)), 6.)
    def portico(s, x, y, w, d, h, rgb, cols=4, rise=0., roof=None, steps=True, dx=0., dy=0., col=.8):
        """Round columns under a flat slab, or under a pediment when rise is given."""
        c = s.at(x, y, dx, dy)
        for i in range(cols):
            u = -w / 2 + col + (w - 2 * col) * i / max(cols - 1, 1); q = c + s.r * u + s.f * (d / 2 - col); s.lathe(q, [(col * .65, 0), (col * .5, .5), (col * .42, h - 1.5), (col * .62, h - 1.)], 0, rgb, 8, 10.)
        s.box(s.square(x, y, w, d, dx, dy), h - 1., h, rgb)
        if rise: s.gable(x, y, w, d, h, rise, roof or rgb, rgb, over=.4, verge=rgb, dx=dx, dy=dy)
    def arcade(s, poly, h, wide, gap, rgb=DARK, kind='arch'): s.windows(poly, 0., h, wide, gap, rgb, kind)
    def front_gable(s, x, y, w, h, rise, rgb, thick=.8, steps=None, dx=0., dy=0.):
        """A shaped gable wall that stands above the roof behind it. steps lists (share of half width, share of rise)."""
        c = s.at(x, y, dx, dy); half = steps or [(1, 0), (0, 1)]; pts = [(-w / 2, 0)] + [(-w / 2 * a, h + rise * b) for a, b in half] + [(w / 2 * a, h + rise * b) for a, b in half[::-1]] + [(w / 2, 0)]
        poly = shapely.make_valid(shapely.Polygon(pts))
        for v in (-thick / 2, thick / 2): s.add(rgb, [tuple(s.P(c, p[0], v, p[1]) for p in t) for t in _cap(poly, 0)])
        s.add(rgb, [t for a, b in zip(pts[:-1], pts[1:]) for t in _quad(s.P(c, a[0], -thick / 2, a[1]), s.P(c, b[0], -thick / 2, b[1]), s.P(c, b[0], thick / 2, b[1]), s.P(c, a[0], thick / 2, a[1]))])

    # --- Hindu temples
    def gopuram(s, x, y, w, d, base, h, tiers=5, stone=0x7d8fa6, palette=FIGURES, dx=0., dy=0., gold=GOLD, body=None):
        """A gate tower: a stone base with a tall doorway, tiers crowded with painted figures, and a barrel top with a row of gold pots."""
        c = s.at(x, y, dx, dy); s.box(s.square(x, y, w, d, dx, dy), -1, base, stone); s.box(s.square(x, y, w + .9, d + .9, dx, dy), base - .7, base, palette[4 % len(palette)])
        for v in (-1, 1): s.add(DARK, s._opening(lambda a, q: s.P(c, a, v * (d / 2 + .1), q), w * .17, 0, base * .78, 'square'), 8.)
        for v in (-1, 1):
            for u in (-.42, -.27, .27, .42): s.add(palette[4 % len(palette)], _beam(s.P(c, u * w, v * (d / 2 + .08), 0), s.P(c, u * w, v * (d / 2 + .08), base - .7), .3), 5.)
        top = h * .86; H = (top - base) / tiers; hh = base
        for k in range(tiers):
            f = 1 - .52 * (k + .4) / tiers; W, E = w * f, d * (1 - .45 * (k + .4) / tiers); col = (body or palette)[k % len(body or palette)]; s.box(s.square(x, y, W - .5, E - .5, dx, dy), hh, hh + H, col); s.box(s.square(x, y, W + .3, E + .3, dx, dy), hh + H * .82, hh + H, palette[(k + 2) % len(palette)], fine=12.)
            for v in (-1, 1): s.add(DARK, s._opening(lambda a, q: s.P(c, a, v * (E / 2 - .1), q), W * .08, hh + .1, hh + H * .72, 'square'), 5.)
            for a, b, m in ((s.P(c, -W / 2, E / 2, hh), s.P(c, W / 2, E / 2, hh), W), (s.P(c, W / 2, -E / 2, hh), s.P(c, -W / 2, -E / 2, hh), W), (s.P(c, W / 2, E / 2, hh), s.P(c, W / 2, -E / 2, hh), E), (s.P(c, -W / 2, -E / 2, hh), s.P(c, -W / 2, E / 2, hh), E)):
                n = max(int(m / 1.15), 2)
                for i in range(n):
                    t = (i + .5) / n
                    if m == W and abs(t - .5) < .09: continue
                    p = [a[j] + (b[j] - a[j]) * t for j in range(2)]; z1 = H * s.rng.uniform(.55, .78); s.lathe(p, [(.36, 0), (.42, z1 * .45), (.2, z1 * .72), (.24, z1 * .85), (0, z1)], hh, palette[s.rng.integers(len(palette))], 4, 5.)
            hh += H
        W, E = w * .5, d * .55; n = 8; col = palette[2]                              # barrel top
        arc = [(E / 2 * math.cos(i * math.pi / n), (h - top) * .75 * math.sin(i * math.pi / n)) for i in range(n + 1)]
        for (v0, z0), (v1, z1) in zip(arc[:-1], arc[1:]): s.add(col, _quad(s.P(c, -W / 2, v0, hh + z0), s.P(c, W / 2, v0, hh + z0), s.P(c, W / 2, v1, hh + z1), s.P(c, -W / 2, v1, hh + z1))); s.add(palette[5 % len(palette)], [(s.P(c, e * W / 2, 0, hh), s.P(c, e * W / 2, v0, hh + z0), s.P(c, e * W / 2, v1, hh + z1)) for e in (-1, 1)])
        for i in range(5): s.lathe(c + s.r * W * (i / 4 - .5) * .84, [(.12, 0), (.3, .35), (.1, .7), (.05, 1.3), (0, 1.35)], hh + (h - top) * .74, gold, 6, 6.)
    def vimana(s, x, y, w, h0, h, palette=(0xe6dccb, 0xd8c08a), gold=GOLD, dx=0., dy=0.):
        """The stepped shrine tower over a sanctum, with a ribbed dome and one gold pot."""
        c = s.at(x, y, dx, dy); H = (h - h0); hh = h0
        for k in range(3): f = 1 - .2 * k; s.box(s.square(x, y, w * f, None, dx, dy), hh, hh + H * .16, palette[k % 2]); s.box(s.square(x, y, w * f + .4, None, dx, dy), hh + H * .13, hh + H * .16, palette[(k + 1) % 2], fine=10.); s.pinnacles(s.square(x, y, w * f - .3, None, dx, dy), hh + H * .16, H * .12, palette[(k + 1) % 2], 1.6, .6); hh += H * .16
        s.lathe(c, [(w * .24, 0), (w * .24, H * .07), (w * .33, H * .12), (w * .32, H * .22), (w * .2, H * .33), (0, H * .38)], hh, palette[1], 8); s.lathe(c, [(.1, 0), (.32, .4), (.1, .8), (0, 1.5)], hh + H * .36, gold, 6, 8.)
    def stripes(s, poly, h, a=0xb4524a, b=0xeee8dc, step=1.1):
        """The red and white painted walls of South Indian temples."""
        for p, q in _edges(shapely.simplify(poly, .2)):
            L = np.hypot(*(q - p)); n = max(int(L // step) | 1, 1); t = (q - p) / L; o = np.array([t[1], -t[0]]) * .05
            for i in range(0, n, 2): u, v = p + t * L * i / n + o, p + t * L * (i + 1) / n + o; s.add(a, _quad((*u, s.z - .5), (*v, s.z - .5), (*v, s.z + h), (*u, s.z + h)), 9.)
    def figures(s, poly, h, palette=FIGURES, step=2.6, H=1.2):
        for i, p in enumerate(shapely.get_coordinates(shapely.line_interpolate_point(poly.exterior, np.arange(0, poly.exterior.length, step)))): s.lathe(p, [(.4, 0), (.42, H * .5), (.2, H * .72), (.25, H * .86), (0, H)], h, palette[i % len(palette)], 4, 5.)

    def out(s, Walls): return [Walls(*w) for w in s.walls] + [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items()]
