"""Shopping malls modelled by hand from reference photos. OpenStreetMap often maps a mall as stacked pieces; their outlines are kept as the plan,
while heights, colours and skins follow the photos. Each function gets a Site (see worship.py) and the outlines of the pieces, by OSM id."""
import json
import math
import numpy as np
import shapely
from common import WORK
from faith import muted, tone
from shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from worship import Site

MASONRY, BLANK = 1 << 29, 1 << 31            # flags on a wall colour for the renderer: small windows in a solid wall, or no windows
WHITE, STEEL, DARK, GREEN = 0xecebe7, 0xc9cdcf, 0x3c4246, 0x7fa25a
SITES = {}


def clean(g, tol=.15): g = shapely.simplify(shapely.make_valid(g), tol); return max(shapely.get_parts(g), key=shapely.area)
def smooth(g, r): return clean(shapely.buffer(shapely.buffer(shapely.buffer(g, -r), 2 * r), -r), .12)
def grow(g, d): return clean(shapely.buffer(g, d, join_style='mitre', mitre_limit=2.), .05)


class Mall(Site):
    def run(s, poly, step, keep=lambda m, n: True):
        """Points along the outside of an outline: for each stretch its start, end and outward direction. keep(middle, outward) picks sides."""
        for a, b in _edges(poly):
            L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); k = max(1, round(L / step))
            for i in range(k):
                p, q = a + (b - a) * i / k, a + (b - a) * (i + 1) / k
                if keep((p + q) / 2, n): yield p, q, n
    def band(s, poly, h0, h1, out, rgb, fine=12.):
        """A ledge or slab edge that stands proud of the wall all round."""
        g = grow(poly, out); s.add(rgb, _wall(g, s.z + h0, s.z + h1) + _cap(shapely.difference(g, grow(poly, -.4)), s.z + h1), fine)
    def panels(s, poly, h0, h1, w, h, palette, out=.12, fill=1., gap=.12, keep=lambda m, n: True, tri=False, bulge=lambda v: 0., fine=9.):
        """Cladding of separate panels in mixed shades. fill is the share that is there, the rest leaves the wall behind open to view."""
        n = max(1, round((h1 - h0) / h)); H = (h1 - h0) / n
        for a, b, o in s.run(poly, w, keep):
            t = (b - a); L = np.hypot(*t); g = t / L * min(gap, L / 4) / 2
            for k in range(n):
                y0, y1 = h0 + k * H + gap / 2, h0 + (k + 1) * H - gap / 2; f = lambda p, y: (*(p + o * (out + bulge((y - h0) / (h1 - h0)))), s.z + y); c = [f(a + g, y0), f(b - g, y0), f(b - g, y1), f(a + g, y1)]
                cells = ([(c[0], c[1], c[3])], [(c[1], c[2], c[3])]) if tri else (_quad(*c),)
                for cell in cells:
                    if s.rng.random() < fill: s.add(int(s.rng.choice(palette)), cell, fine)
    def skin(s, poly, h0, h1, holes, rgb, out=.6, keep=lambda m, n: True, top=None):
        """A continuous sheet in front of a wall with openings cut in it. holes and top work on distance along the wall and height."""
        u = 0.; segs = []
        for a, b, o in s.run(poly, 5., keep): L = np.hypot(*(b - a)); segs.append((u, L, a, b, o)); u += L
        cut = shapely.union_all(holes(u, h1 - h0)); shapely.prepare(cut)
        for u0, L, a, b, o in segs:
            hi = [(u0 + L * k / 4, (top(u0 + L * k / 4) if top else h1 - h0)) for k in range(5)]; q = shapely.difference(shapely.Polygon([(u0, 0), (u0 + L, 0), *hi[::-1]]), cut)
            f = lambda p: (*(a + (b - a) * (p[0] - u0) / L + o * out), s.z + h0 + p[1]); s.add(rgb, [tuple(f(p) for p in t) for t in _cap(q, 0)])
    def tilt(s, poly, h0, h1, k0, k1, rgb, top=None, roof=None):
        """Leaning walls: the outline is scaled by k0 at the bottom and k1 at the top. roof is a height for each x, y, if it slopes."""
        c = np.array(poly.centroid.coords[0]); q = shapely.get_coordinates(shapely.geometry.polygon.orient(poly)); lo, hi = c + (q - c) * k0, c + (q - c) * k1; H = roof or (lambda x, y: h1)
        s.add(rgb, [t for a, b, d, e in zip(lo[:-1], lo[1:], hi[1:], hi[:-1]) for t in _quad((*a, s.z + h0), (*b, s.z + h0), (*d, s.z + H(*d)), (*e, s.z + H(*e)))]); s.add(top or rgb, _cap(shapely.Polygon(hi), lambda x, y: s.z + H(x, y))); s.add(rgb, _cap(shapely.Polygon(lo), s.z + h0))
        n = 5; f = lambda a, b, m: (*(a + (b - a) * m), 0)
        for j in range(1, n):                                                          # seams between the panels
            for a, b, d, e in zip(lo[:-1], lo[1:], hi[1:], hi[:-1]):
                m = j / n; u, v = a + (e - a) * m, b + (d - b) * m
                if np.hypot(*(v - u)) > 1: o = np.array([(v - u)[1], -(v - u)[0]]) / np.hypot(*(v - u)) * .06; s.add(0x9ba3a2, _beam((*(u + o), s.z + h0 + (H(*e) - h0) * m), (*(v + o), s.z + h0 + (H(*d) - h0) * m), .16), 6.)
    def slab(s, poly, h, rgb, thick=.9, top=None): s.add(rgb, _wall(poly, s.z + h - thick, s.z + h) + _cap(poly, s.z + h - thick)); s.add(top or rgb, _cap(poly, s.z + h))
    def cols(s, poly, h0, h1, step, r, rgb, inset=1.2, keep=lambda m, n: True, n=8):
        for a, b, o in s.run(grow(poly, -inset), step, keep): s.add(rgb, _lathe(*a, [(r, 0), (r, h1 - h0)], s.z + h0, n), 10.)
    def rail(s, poly, h, rgb=0xb9bfc1, H=1.1, inset=.3): s.add(rgb, _wall(grow(poly, -inset), s.z + h, s.z + h + H), 5.)
    def out(s, Walls): return [Walls(*w) for w in s.walls] + [(c, np.array(t, float), f) for (c, f), t in s.part.items()]


def ngee_ann(s, p):
    """Red-brown granite all over: a five-storey podium with paler bands and a curved colonnade round the plaza, and two stepped towers with small square windows."""
    wall, base, pale, roof = 0xa07b6e, 0x7a574d, 0xb99a8e, 0x957263; m = wall | MASONRY; F = 24; pod = clean(p['w539763815'])
    s.lit(pod, 0, 20, m, F, 0xa28b82)
    for h in (5.1, 12.6): s.band(pod, h, h + 1., .3, pale)
    s.band(pod, 19., 20.6, .7, base); s.add(base, _wall(grow(pod, .12), s.z - 1, s.z + .9))
    for o in ('w539763816', 'w539763817'):                                             # one-storey colonnades that curve round the plaza
        g = clean(p[o]); s.box(grow(g, -2.6), 0, 5, base); s.slab(g, 6., wall, 1.5, 0xa8887c); s.cols(g, 0, 4.6, 5., .55, pale, .9); s.rail(g, 6., base, .9)
    mid = clean(p['w539763811']); s.lit(mid, 20, 28, m, F, 0xa28b82); s.band(mid, 27., 28.6, .5, base)
    for o in ('w539763809', 'w539763810'): g = clean(p[o]); s.box(g, 28, 30.5, wall); s.hip(g, 30.5, 4., roof, .5, .8)
    f = clean(p['w539763814']); s.box(f, 10., 22., wall); s.band(f, 21., 22.6, .4, base); c = np.array(f.centroid.coords[0]); w = 11.   # the bowed entrance with its glass screen above
    s.add(0x44605f, _quad(*[s.P(c, a, 5.2, h) for a, h in ((-w, 22.6), (w, 22.6), (w, 29.5), (-w, 29.5))])); s.add(base, _beam(s.P(c, -w - .6, 5.2, 30), s.P(c, w + .6, 5.2, 30), 1.4))
    for a in np.linspace(-w, w, 9): s.add(pale, _beam(s.P(c, a, 5.3, 22.6), s.P(c, a, 5.3, 29.5), .35), 6.)
    s.add(0x2f3337, _quad(*[s.P(c, a, 6.6, h) for a, h in ((-6, 0), (6, 0), (6, 8), (-6, 8))]))
    for body, step, crown, cap in (('w539763800', 'w539763804', 'w539763802', 'w539763801'), ('w539763808', 'w539763807', 'w539763806', 'w539763805')):
        g = clean(p[body], .3); s.lit(g, 20, 71, m, F, roof)
        for h in (30.4, 41.4, 52.4, 63.4): s.band(g, h, h + .9, .14, pale, 10.)
        s.band(g, 70.2, 71.4, .5, base); g = clean(p[step], .3); s.lit(g, 71, 78, m, F, roof); s.band(g, 77.2, 78.4, .4, base)
        g = clean(p[crown], .3); s.box(g, 78, 81, wall, roof); s.band(g, 80.4, 81.4, .3, base); g = clean(p[cap], .3); s.box(g, 81, 84, 0x6a4a42, roof); s.hip(g, 84, 4., roof, .8, .7)


def ion(s, p):
    """A bulging skin of silver and dark green glass triangles, and in front of it a waving steel lattice held up by branching columns."""
    pod = clean(p['w539668179'], .3); s.lit(grow(clean(p['w539668178'], .3), -.8), 0, 7, 0xa3a69f, 4); body = grow(pod, -1.2); s.lit(body, 6.6, 22., 0x59666a, 4, 0x8c9294)
    bulge = lambda v: 1.2 + 2.2 * math.sin(math.pi * min(max(v, 0), 1)) ** .8; s.slab(pod, 7.4, 0x8a8f8f, .9)
    s.panels(body, 7.4, 21., 3.2, 2.7, (0x4d5f60, 0x5f7072, 0x7d8b8d, 0x9aa5a7, 0xb4bcbd, 0x3f5152), fill=.86, tri=True, bulge=bulge)
    s.band(body, 20.8, 22.6, 1.6, 0x9ba1a3); g = grow(body, -5); s.add(GREEN, _cap(g, s.z + 22.5))
    can = clean(p['w539668177'], .2); a, b = np.array(can.bounds[:2]), np.array(can.bounds[2:]); x0, x1 = a[0] - 3, b[0] + 3; back = grow(pod, .2)          # the canopy
    def top(x, y): u = min(max((x - x0) / (x1 - x0), 0), 1); d = min(shapely.distance(shapely.Point(x, y), back) / 13, 1.4); return s.z + 21.8 + d * (1.5 + 7.5 * math.sin(math.pi * min(u * 1.25, 1)) ** 1.5) - 2.2 * d * (u > .8) * (u - .8) * 5
    front = shapely.intersection(shapely.buffer(can, 4.5), shapely.box(x0, a[1] - 1, x1, b[1] + 6)); front = clean(shapely.union(front, can), .2); G = 3.; pt = lambda i, j: (x0 + G * i + G / 2 * (j % 2), a[1] - 2 + G * .87 * j)
    N, M = int((x1 - x0) / G) + 1, int((b[1] + 8 - a[1]) / (G * .87)) + 2; shapely.prepare(front); inside = lambda q: shapely.contains_xy(front, *q); P3 = lambda q: (*q, top(*q)); seen = set()
    for j in range(M):
        for i in range(N):
            A, B, C, D = pt(i, j), pt(i + 1, j), pt(i + j % 2, j + 1), pt(i + 1 + j % 2, j + 1)
            for tri in ((A, B, C), (B, D, C)):
                if sum(map(inside, tri)) < 2: continue
                s.add(0xbfc7c9 if s.rng.random() < .7 else 0xa8b2b5, [tuple(P3(q) for q in tri)])
                for e in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
                    k = tuple(sorted((round(q[0], 1), round(q[1], 1)) for q in e))
                    if k not in seen: seen.add(k); s.add(0x7f8689, _beam(P3(e[0]), P3(e[1]), .22), 7.)
    rim = [q for q in shapely.get_coordinates(shapely.segmentize(front.exterior, 3.))]
    for q, r in zip(rim[:-1], rim[1:]): s.add(0xd5d9da, _beam(P3(q), P3(r), .8), 14.)
    for u in (.24, .46, .68, .87):                                                         # branching columns
        x = x0 + (x1 - x0) * u; ys = [y for y in np.arange(a[1], b[1] + 5, .5) if inside((x, y))]
        if not ys: continue
        y = ys[int(len(ys) * .62)]; f = (x, y); s.add(0xdde0e1, _lathe(x, y, [(.85, 0), (.8, 13)], s.z, 10))
        for dx, dy in ((-7, 3), (7, 3), (-5, -4), (5, -4)):
            q = (x + dx, y + dy); r = q if inside(q) else (x + dx * .5, y + dy * .4); s.add(0xdde0e1, _beam((x, y, s.z + 12.5), (*r, top(*r) - .2), .7))


def vivocity(s, p):
    """Toyo Ito's white waves: a car park wrapped in a sheet with bone-like holes, plain and textured boxes behind it, and rippling terraces towards the sea."""
    car, box, mid, sky = (clean(p[o], .25) for o in ('w469423364', 'w469423348', 'w469423343', 'w469423362'))
    def bones(n, slant=.35):
        def f(U, H):
            r = np.random.default_rng(n); out = []; u = 4.
            while u < U - 3:
                w, h = r.uniform(1.6, 3.2), r.uniform(4., 8.); lo = r.random() < .5; y = r.uniform(1., 6.) if lo else r.uniform(H - 9, H - 5); e = shapely.affinity.scale(shapely.Point(0, 0).buffer(1, quad_segs=5), w, h)
                out.append(shapely.affinity.translate(shapely.affinity.skew(e, xs=math.degrees(slant) * r.uniform(.3, 1.4)), u, y)); u += w * 2 + r.uniform(-.6, 2.2)
            return out
        return f
    wave = lambda H, k: lambda u: H + 1.4 * math.sin(u * .31 + k) + .9 * math.sin(u * .13 + 2 * k)
    s.box(grow(car, -1.4), 0, 25, 0x4a4f53, 0xb4b6b4); s.skin(car, 0, 27, bones(3), WHITE, 0., top=wave(26, 1.)); c = s.at(0, 0); e = max(shapely.get_coordinates(car), key=lambda q: q[0]); q = e + (-13, 0)
    s.add(0x5c6165, _wall(shapely.Point(q).buffer(9), s.z + 25, s.z + 28)); s.add(0x8c9092, _cap(shapely.Point(q).buffer(9).difference(shapely.Point(q).buffer(4)), s.z + 27.6))     # head of the spiral ramp
    r = car.centroid; s.box(shapely.box(r.x - 38, r.y - 7, r.x - 18, r.y + 5), 25, 28, 0x6a6f73, 0x9ea2a3)
    s.box(box, 0, 22, 0xb7babb, 0xc6c7c4); s.panels(box, 1, 21, 5., 3.6, (0xc3c6c7, 0xbabdbf, 0xcbcdcd), .1); s.box(grow(mid, -.2), 0, 17, 0x737779, 0xc9cac6)
    s.lit(grow(sky, -4.5), 0, 11.4, 0xd9dad6, 6, 0xc2bba9); s.solid.append(grow(sky, -4.5)); s.slab(sky, 6.2, WHITE, 1.1); s.slab(sky, 12., WHITE, 1.5, 0xcfc9b8); s.rail(sky, 12.); s.rail(sky, 6.2)
    g = clean(shapely.intersection(shapely.buffer(sky, -16), shapely.box(*sky.bounds)), .3); pool = clean(shapely.buffer(shapely.buffer(g, -17), 8), .4); s.add(0x86b9c2, _cap(pool, s.z + 12.12)); s.add(GREEN, _cap(shapely.difference(g, shapely.buffer(pool, 3)), s.z + 12.08))
    s.cols(sky, 0, 11., 11., .6, WHITE, 2.2)
    for o, h in (('w469423331', 17.), ('w172360767', 17.), ('w172360768', 17.), ('w469423336', 17.), ('w469423340', 12.)):      # restaurants under overhanging lids
        if o in p: g = clean(p[o], .25); s.lit(grow(g, -2.4), 0, h - 1, 0xd9dad6, 6); s.slab(g, 6.2, WHITE, 1.1); s.slab(g, 11.8, WHITE, 1.2); s.rail(g, 11.8); s.slab(shapely.buffer(g, 1.5), h, WHITE, 1.2, 0xdedcd4); s.cols(g, 0, h - 1, 9., .5, WHITE, 1.4)
    for o in ('w469423354', 'w469423365', 'w469423350'): g = clean(p[o], .25); s.lit(grow(g, -2), 0, 5, 0xd9dad6, 6); s.slab(g, 6., WHITE, 1.1, 0x9fb08a)
    b = mid.bounds; n = np.array([-.17, .985]); a = np.array([b[0] + 14, mid.bounds[3] - 34])                                    # the rolled sign over the plaza
    s.add(WHITE, [t for k in range(10) for t in _quad(*[(*(a + np.array([x, 0]) + n * (6 * math.cos(v))), s.z + 14 + 7.5 * math.sin(v)) for x, v in ((0, k * .4 - .6), (30, k * .4 - .6), (30, k * .4 - .2), (0, k * .4 - .2))])])


def tangs(s, p):
    """A pale stone block with a grid of panels, under deep green tiled eaves that turn the corner in tiers, with red columns."""
    main = clean(p['w539668175']); tile, red = 0x3f7d68, 0x9a3f36; s.lit(main, 0, 21.4, 0xd6d3c8 | MASONRY, 5, 0xb2a696); s.panels(main, 5.4, 18., 3.4, 3.1, (0xdcd9cf, 0xd3d0c5, 0xe1dfd6), .08, .72, .3); s.band(main, 21., 22.4, .3, 0xd9d6cc)
    def eave(o, top, drop, over=0.):
        g = clean(p[o], .1); g = grow(g, over) if over else g; f = lambda x, y: s.z + top - drop * min(shapely.distance(shapely.Point(x, y), main) / 5.2, 1.3); s.add(tile, _cap(g, f)); s.add(red, _cap(g, lambda x, y: f(x, y) - .7))
        for a, b in _edges(g): s.add(0x356b59, _quad((*a, f(*a) - .75), (*b, f(*b) - .75), (*b, f(*b)), (*a, f(*a))))
        for a, b, _ in s.run(g, 1.3, lambda m, n: shapely.distance(shapely.Point(m), main) > 2): c = shapely.get_coordinates(shapely.shortest_line(shapely.Point(a), main))[1]; s.add(0x5a9a84, _beam((*a, f(*a) + .08), (*c, f(*c) + .08), .22), 6.)
    eave('w539668172', 22.2, 3.4, .6); eave('w539668170', 22.2, 3., .6); eave('w539668171', 22.2, 3., .6); eave('w539668173', 13.4, 2.6); eave('w539668174', 6.6, 2.4); g = clean(p['w539668174'])
    s.cols(g, 0, 5., 5.5, .45, red, .8)


def marriott(s, p):
    """The hotel above Tangs: a white eight-sided tower ringed by window bands, under a flared pagoda roof."""
    a = np.arange(8) * math.pi / 4 + math.pi / 8; c = np.array(s.geom.centroid.coords[0]); R = math.sqrt(s.geom.area / 2.83); oct_ = lambda r: shapely.Polygon([c + r * np.array([math.cos(t), math.sin(t)]) for t in a])
    s.box(oct_(R + 2), 17, 25, 0xe3e1d9); s.lit(oct_(R - .5), 24, 75, 0x59666e, 30)
    for k in range(17): h = 25 + k * 2.95; g = oct_(R); s.add(WHITE, _wall(g, s.z + h, s.z + h + 1.25) + _cap(g, s.z + h + 1.25) + _cap(g, s.z + h), 40.)
    for t in a: q = c + R * np.array([math.cos(t), math.sin(t)]); s.add(WHITE, _beam((*q, s.z + 24), (*q, s.z + 75), 1.5))
    s.box(oct_(R - .8), 75, 78, 0x9a3f36); prof = [(1.3, 76.6), (1.06, 79.2), (.78, 81.6), (.5, 84.), (.24, 87.), (.06, 89.)]; N = 8; tile, red = 0x62a08f, 0x97392f
    def pt(k, r, h, m): t = a[k % N] + m * math.pi / 4; d = 1 / math.cos(abs(m - .0) * math.pi / 4) if m else 1.; q0, q1 = [np.array([math.cos(a[j % N]), math.sin(a[j % N])]) for j in (k, k + 1)]; lift = (abs(2 * m - 1) ** 2.2) * 3.4 * max(r - .9, 0) / .4; return (*(c + R * r * (1 + .1 * abs(2 * m - 1) ** 2 * (r > 1.2)) * (q0 * (1 - m) + q1 * m)), s.z + h + lift)
    M = np.linspace(0, 1, 7)
    for k in range(N):
        for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]):
            for m0, m1 in zip(M[:-1], M[1:]): s.add(tile if r1 < 1.05 else red, _quad(pt(k, r0, h0, m0), pt(k, r0, h0, m1), pt(k, r1, h1, m1), pt(k, r1, h1, m0)))
        for m0, m1 in zip(M[:-1], M[1:]): s.add(red, _quad(pt(k, 1.3, 76.2, m0), pt(k, 1.3, 76.2, m1), pt(k, .9, 77.6, m1), pt(k, .9, 77.6, m0)) + _quad(pt(k, 1.3, 76., m0), pt(k, 1.3, 76., m1), pt(k, 1.3, 76.7, m1), pt(k, 1.3, 76.7, m0)))
        for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]): s.add(red, _beam(pt(k, r0, h0 + .2, 0), pt(k, r1, h1 + .2, 0), .7), 14.)


def bugis_plus(s, p):
    """Two halves: a box striped in reds behind, and in front a stack of curving tiers studded all over with white crystal hexagons, with planted terraces."""
    rear = shapely.intersection(s.geom, s.rect(-.35, 1.2, -1.2, -.12)); rear = clean(rear); s.box(grow(rear, -.3), 0, 38, 0x6d332d, 0xa9a69f); s.panels(rear, 5, 38, 1.7, 8.2, (0x8e3a30, 0xa34a3a, 0x73302b, 0xb55d45, 0x5f4642, 0x85503f), 0., 1., .1)
    rest = clean(shapely.difference(s.geom, s.rect(-.35, 1.2, -1.2, -.12))); full = smooth(rest, 6); left = smooth(shapely.intersection(s.geom, s.rect(-1.2, -.3, -1.2, 1.2)), 6)
    s.lit(grow(full, -3.2), 0, 6, 0x6b6f72, 9, 0x8b8e8d); s.cols(full, 0, 6, 8., .45, 0xd9dbda, 1.6)
    def tier(g, h0, h1):
        s.lit(grow(g, -.5), h0, h1, 0x555b5e, 9, GREEN); s.band(g, h1 - .3, h1 + 1., .5, WHITE, 40.); s.band(g, h0 - .2, h0 + .5, .4, WHITE, 40.); dx, dy = 2.5, 2.16; n = int((h1 - h0 - .8) / dy)
        for r in range(n):
            y = h0 + 1.6 + r * dy; k = 0
            for a, b, o in s.run(g, dx):
                k += 1; t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2 + (b - a) * (.25 if r % 2 else -.25)
                if s.rng.random() < .1: continue
                q = [(*(m + t * 1.12 * math.cos(v) + o * .15), s.z + y + 1.12 * math.sin(v)) for v in np.arange(6) * math.pi / 3 + math.pi / 6]; top = (*(m + o * .6), s.z + y); s.add(0xe9ebea if s.rng.random() < .6 else 0xd3d8d9, [(q[i], q[(i + 1) % 6], top) for i in range(6)], 9.)
    tier(full, 6, 16); mid = smooth(shapely.intersection(full, s.rect(-.62, 1.2, -1.2, .86)), 5); tier(mid, 16, 24)
    tier(smooth(shapely.intersection(full, s.rect(-.55, .12, -1.2, .8)), 5), 24, 34); tier(smooth(shapely.intersection(full, s.rect(.42, 1.2, -1.2, .7)), 5), 24, 30)
    for g, h in ((mid, 24.6), (full, 16.6)):                                              # planting along the terraces
        for a, b, o in s.run(grow(g, -1.6), 2.6):
            if s.rng.random() < .7: r = s.rng.uniform(.9, 1.7); s.add(int(s.rng.choice((0x5f8a43, 0x6f9a4c, 0x527a3c))), _lathe(*a, [(r * .5, 0), (r, r * .6), (r * .6, r * 1.2), (0, r * 1.5)], s.z + h, 6), 12.)


def orchard_central(s, p):
    """Overlapping sheets of pale grey glass panels with dark gaps between, a glass escalator tube climbing across the front, and a garden on the roof."""
    g = clean(shapely.union_all([p['w1344794475'], shapely.buffer(p['w1344794476'], .3)]), .4); road = lambda m, n: n[1] > -.35 or m[0] > s.at(.35, 0)[0]; greys = (0x8f989d, 0x9aa3a7, 0x868f95, 0xa6aeb1)
    s.lit(grow(g, -2.4), 0, 6, 0x6d7478, 11, 0x8b8e8d); s.cols(g, 0, 6, 9., .5, 0xb9bec0, 1.4); s.lit(grow(g, -.8), 6, 44, 0x767f84, 11, 0xa7a9a5)
    for h0, h1, out, lo, hi in ((6, 15, .4, -2, 2), (16.2, 24.5, 1.5, -2, 2), (25.8, 33.5, .7, -2, 2), (34.6, 45.2, 2.3, -.25, 2)):
        k = grow(g, out); keep = lambda m, n, lo=lo, hi=hi: road(m, n) and lo < (m - s.c) @ np.array([1., 0]) / s.A < hi; s.panels(k, h0, h1, 2.6, 3.5, greys, 0., .84, .14, keep); s.slab(k, h0 + .3, 0x565d61, .5) if out < 2 else None
    s.box(grow(g, -9), 44, 47.5, 0x7d878c, 0x9ea19d); s.add(GREEN, _cap(shapely.difference(grow(g, -1.6), grow(g, -5)), s.z + 44.1)); s.rail(g, 44.)
    path = [(a + b) / 2 + n * 3. for a, b, n in s.run(shapely.convex_hull(grow(g, 1.)), 4., lambda m, n: n[1] > .2 and m[0] > s.c[0] - 5)]; path = sorted(path, key=lambda q: q[0])
    for i, (a, b) in enumerate(zip(path[:-1], path[1:])):
        k = len(path) - 1; h = lambda j: s.z + 9 + 19 * (1 - j / k); s.add(0x9db3b5, _beam((*a, h(i) + 1.6), (*b, h(i + 1) + 1.6), 3.)); s.add(0xd5d9d9, _beam((*a, h(i) - .3), (*b, h(i + 1) - .3), 3.4) + _beam((*a, h(i) + 3.3), (*b, h(i + 1) + 3.3), 3.2))


def star_vista(s, p):
    """Leaning silver volumes stacked at angles on raking white columns, with green glass between them and a wedge roof that points out at the top."""
    g = {k[-3:]: clean(v, .3) for k, v in p.items()}; silver, glass = 0xd3d8d5, 0x55736d; pod = clean(s.geom, .3); s.lit(grow(clean(g['791'], .5), -.4), 0, 5, 0xcfd3d0, 11); s.slab(pod, 5.8, WHITE, .8, 0xc9c7bd); s.solid.append(g['791']); s.cols(pod, 0, 5, 9., .45, WHITE, 1.4)
    for o in ('789', '790', '788'): s.lit(grow(g[o], -.4), 0, 5, 0xcfd3d0, 11)
    for o in ('786', '787'): s.lit(g[o], 5.8, 15., 0x8fa3a0, 11); [s.band(g[o], h, h + .9, .3, WHITE) for h in (6., 9., 12., 14.6)]
    for o in ('784', '785'): s.tilt(g[o], 5.8, 16, .72, 1.05, silver)
    s.lit(g['783'], 11, 19., 0x8fa3a0, 11); s.band(g['783'], 10.4, 11.6, .8, WHITE)
    hall = g['782']; c = np.array(hall.centroid.coords[0]); q = shapely.get_coordinates(shapely.segmentize(grow(hall, -4).exterior, 13.))
    for i, a in enumerate(q[:-1]): b = a + (c - a) / np.hypot(*(c - a)) * (4. if i % 2 else -1.5); s.add(WHITE, _beam((*b, s.z + 5.5), (*a, s.z + 18.5), 1.5))
    s.lit(grow(clean(shapely.union(hall, g['780'])), -1.6), 17.5, 32, glass, 11); s.tilt(g['780'], 18, 30.5, .82, .97, glass); s.tilt(hall, 17.5, 24.5, .9, 1., silver); s.tilt(hall, 25.6, 31, .97, 1.04, silver)
    s.lit(grow(g['781'], -2.2), 30.5, 40, glass, 11); s.slab(grow(g['781'], .8), 32., WHITE, 1.); s.tilt(g['781'], 33., 40., .97, 1.02, silver, 0xc6cbc8)
    for o, up in (('793', 5.), ('792', 7.)):
        b = g[o].bounds; f = lambda x, y, b=b, up=up: 42. + up * max(0., (x - b[0]) / (b[2] - b[0])) ** 1.6; s.lit(grow(g[o], -2.5), 40, 42.5, glass, 11); s.tilt(g[o], 41.5, 47., .95, 1.03, silver, 0xc6cbc8, f)


def raffles_city(s, p):
    """I. M. Pei's podium: smooth walls of square silver panels, rounded at the corners, over a glazed ground floor."""
    g = clean(s.geom, .2); s.lit(grow(g, -1.6), 0, 6.2, 0x9aa0a4, 8); s.lit(grow(g, -.4), 6, 30, 0x9fa5a9, 8, 0xb9bbba); s.slab(g, 6.6, 0xb5babd, .8); s.cols(g, 0, 6, 9., .6, 0xc3c7ca, .9)
    s.panels(g, 6.8, 13.4, 4.2, 3.3, (0xc4c9cc, 0xbdc3c7, 0xcacfd1), .1, .55, .1); s.panels(g, 13.4, 30.6, 4.2, 4.3, (0xc4c9cc, 0xbfc5c8, 0xc9ced0), .1, 1., .1); s.band(g, 30., 31., .15, 0xb1b6b9); s.box(grow(g, -34), 30, 34, 0xaab0b4, 0xb5babb)


def wisma(s, p):
    """A stepped tower of deep blue mirror glass over a green glass front held in a blue steel frame."""
    pod = clean(p['w539763824'], .2); front = lambda m, n: n @ s.f > .8; s.lit(pod, 0, 22, 0x6f9296, 18, 0xa4a3a0); s.panels(pod, 9, 21.6, 2.6, 3., (0x7fa3a6, 0x8eb0b2, 0x6f9498, 0x9dbabb), .12, .6)
    blue = 0x3f6796; line = [(a, n) for a, b, n in s.run(grow(pod, 4.2), 8., front)]
    for (a, n), (b, _) in zip(line[:-1], line[1:]):
        s.add(blue, _beam((*a, s.z), (*a, s.z + 27), .9) + _beam((*a, s.z + 26.6), (*b, s.z + 26.6), .8) + _beam((*a, s.z + 14), (*b, s.z + 14), .8) + _beam((*a, s.z + 7), (*b, s.z + 7), .8) + _beam((*a, s.z + 22), (*(a - n * 4.2), s.z + 22), .6))
        s.add(0x5a6c80, _quad((*a, s.z + 25), (*b, s.z + 25), (*(b + n * 3), s.z + 28), (*(a + n * 3), s.z + 28)), 14.)
    s.slab(clean(shapely.intersection(shapely.buffer(pod, 6), clean(s.geom).buffer(1.5)), .3), 7.2, 0xdfe1e1, .7); W = np.array(min(shapely.get_coordinates(pod), key=lambda q: q[0])) + (15, 12); s.box(shapely.intersection(pod, shapely.Point(W).buffer(17)), 20, 28, 0xccd1d4)
    for o, a, b in (('w539763823', 22, 57), ('w539763822', 57, 64), ('w539763821', 64, 71)): g = clean(p[o], .1); s.lit(g, a, b, 0x2f679c, 18, 0x7d8e98); s.panels(g, a + .4, b - .2, 2.6, 3.9, (0x33699b, 0x3c78a9, 0x2b5c8c, 0x4387b0, 0x337f9c), .12, .72, .16)
    g = clean(p['w539763821'], .1); s.band(g, 70.4, 71.4, .1, 0x5c86a8)


def plaza_singapura(s, p):
    """A cream grid of blue windows around an arched teal glass bay with a round clock, a spiral car ramp, and the banded green glass wing in front."""
    old, wing = clean(p['w372072125'], .2), clean(p['w372072104'], .2); cream, teal = 0xe6e0d0, 0x4f93a4; R = np.array([29298., 31481.]); ramp = shapely.Point(R).buffer(12.5, quad_segs=6); body = clean(shapely.difference(old, ramp.buffer(1.5)), .2)
    s.lit(body, 0, 32, cream, 8, 0xbdb9ae); s.band(body, 6., 7.4, .3, 0xb98973); s.band(body, 31., 33., .7, cream)
    for a, b, n in s.run(body, 7.5): s.add(cream, _beam((*(a + n * .3), s.z + 7), (*(a + n * .3), s.z + 32), 1.1), 14.)
    e = max(((a, b) for a, b in _edges(body)), key=lambda q: (q[1] - q[0]) @ np.array([.94, -.33]) if 40 < np.hypot(*(q[1] - q[0])) < 90 else -1e9); m = (e[0] + e[1]) / 2; t = (e[1] - e[0]) / np.hypot(*(e[1] - e[0])); n = np.array([t[1], -t[0]]); w = 11.
    f = lambda u, h, o=1.8: (*(m + t * u + n * o), s.z + h); arch = [(w, 0), (w, 29)] + [(w * math.cos(v), 29 + 8 * math.sin(v)) for v in np.linspace(0, math.pi, 13)[1:-1]] + [(-w, 29), (-w, 0)]; s.add(teal, [(f(0, 20), f(*a), f(*b)) for a, b in zip(arch, arch[1:] + arch[:1])]); s.add(0x3f7d8c, [q for a, b in zip(arch[:-1], arch[1:]) for q in _quad(f(*a), f(*b), f(*b, -8.), f(*a, -8.))])
    for u in np.linspace(-w, w, 9)[1:-1]: s.add(0x7fb7c2, _beam(f(u, 6, 1.95), f(u, 29 + 8 * math.sqrt(1 - (u / w) ** 2), 1.95), .22), 6.)
    for h in range(8, 36, 4): x = w if h < 29 else w * math.sqrt(1 - ((h - 29) / 8) ** 2); s.add(0x7fb7c2, _beam(f(-x, h, 1.95), f(x, h, 1.95), .22), 6.)
    for r, col, o in ((4.6, 0x59463f, 2.1), (3.6, 0xb9bfc0, 2.2), (2.3, 0x4455a0, 2.3)): s.add(col, [(f(0, 27, o), f(r * math.cos(v), 27 + r * math.sin(v), o), f(r * math.cos(v + .393), 27 + r * math.sin(v + .393), o)) for v in np.arange(16) * .393], 12.)
    s.add(0x4c8b90, _quad(f(-15, 6.6, 0), f(15, 6.6, 0), f(15, 6.9, 7), f(-15, 6.9, 7)))
    s.box(shapely.Point(R).buffer(8), 0, 30, 0x6f7173)                                         # the ramp
    for k in range(8): h = 3.4 * k; s.add(0xd2d1cb, _wall(ramp, s.z + h, s.z + h + 1.5) + _cap(ramp, s.z + h + 1.5) + _cap(ramp, s.z + h), 40.)
    s.box(ramp, 27, 31, 0xc4b3a2, 0xb0aea6); s.add(0xe4e4df, _wall(ramp, s.z + 32, s.z + 32.6) + _wall(ramp, s.z + 33.2, s.z + 33.8), 14.)
    s.lit(grow(wing, -.7), 0, 41, 0x55807a, 10, 0xb9b8ae)
    for k in range(10): h = 4 + 4 * k; s.band(wing, h - .5, h + .5, .2, 0xe2dcca, 30.)
    s.band(wing, 38., 42.5, -.2, 0xd9d3c2)


def paragon(s, p):
    """Cream stone with punched shop windows, green glass drums at the entrance and corner, and an open top storey under a broad flat canopy."""
    g = clean(s.geom, .3); road = lambda m, n: n @ s.f > .6; stone = 0xe4dac2; s.lit(grow(g, -.2), 0, 24, stone | MASONRY, 8, 0xb6b1a4); s.panels(g, 12.5, 24, 3.4, 2.3, (0xe7dec8, 0xe1d6bd, 0xeae3d0), .06, .8, .08); s.slab(grow(g, 1.2), 5.6, 0x8b8a83, .7)
    s.panels(g, 6.2, 12., 3.6, 5., (0x47615f, 0x3c5452, 0x57716e), .16, .6, 1.2, road); s.box(grow(g, -5), 24, 29, 0x8d9a99, 0xb6b1a4); s.cols(g, 24, 29.5, 8., .65, stone, .9); s.slab(grow(g, 2.6), 30.4, 0xcfcabc, .9, 0xc6c1b3)
    for a, b, n in s.run(grow(g, 1.), 5.2): m = (a + b) / 2; t = (b - a) / np.hypot(*(b - a)); s.add(0x8fa3a4, _quad(*[(*(m + t * u + n * v), s.z + 30.46) for u, v in ((-1.5, -1.3), (1.5, -1.3), (1.5, .8), (-1.5, .8))]), 8.)
    for x, r in ((-.05, 6.5), (.93, 5.)):                                                       # glass drums on the road side
        q = s.at(x, 1.2); q = shapely.get_coordinates(shapely.shortest_line(shapely.Point(q), g))[1]; s.lit(shapely.Point(q).buffer(r, quad_segs=5), 0, 23, 0x5b8580, 8, 0x9bb0ac)
        for h in (6, 11, 16, 21): s.band(shapely.Point(q).buffer(r, quad_segs=5), h, h + .5, .12, 0xdfe2dd)


#: bearing the front faces, height, storeys (0 where not known), year opened, shape
MODELS = {'w46515799': (28., 88., 0, 1993, ngee_ann), 'w231917869': (28., 30., 0, 2009, ion), 'w46671408': (180., 28., 0, 2006, vivocity), 'w172518499': (242., 22.4, 5, 1982, tangs),
          'w160969934': (242., 89., 0, 1982, marriott), 'w48031573': (132., 38., 0, 2009, bugis_plus), 'w41889999': (15., 47.5, 0, 2009, orchard_central),
          'w104352121': (100., 49., 0, 2012, star_vista), 'w39487263': (210., 30., 0, 1986, raffles_city), 'w172518503': (28., 71., 0, 1986, wisma), 'w539767937': (200., 42.5, 0, 1974, plaza_singapura), 'w172518496': (208., 30.4, 0, 1998, paragon)}
#: buildings with a mapped height worth keeping, and pieces that stay as they are mapped
NAMES = {'w46671408': 'VivoCity', 'w160969934': 'Singapore Marriott Tang Plaza Hotel'}      # not named on the mapped building
MAPPED, LEAVE = {'w160969934', 'w39487263'}, {'w231917896'}


def find(B, parent, keep, base, h, s):
    """Take over the mapped pieces, and write down their outlines for the baking step."""
    ids = B.osm.values; out = {}
    for osm, (_, high, *_) in MODELS.items():
        for i in np.nonzero(ids == osm)[0]:
            kids = [k for k in np.nonzero(parent == i)[0] if ids[k] not in LEAVE]; out[osm] = {ids[k]: shapely.to_wkt(B.geometry.values[k], rounding_precision=2) for k in kids}
            keep[kids] = False; keep[i] = True
            if osm not in MAPPED: base[i] = 0; h[i] = high; s[i] = 4
    json.dump(out, open(f'{WORK}/malls.json', 'w')); print('malls', len(out), 'not found:', [o for o in MODELS if o not in out])


def load():
    if not SITES: SITES.update({o: {k: shapely.from_wkt(w) for k, w in v.items()} for o, v in json.load(open(f'{WORK}/malls.json')).items()})


def build(osm, geom, z): f, _, _, _, fn = MODELS[osm]; s = Mall(geom, z, f, 5, True); fn(s, SITES[osm]); tone(s); s.walls = [(muted(w[0] & 0xffffff) | w[0] & ~0xffffff, *w[1:]) for w in s.walls]; return s
def core(osm, geom): s = build(osm, geom, 0.); return shapely.buffer(shapely.union_all(s.solid), -.3, join_style='mitre') if s.solid else None
