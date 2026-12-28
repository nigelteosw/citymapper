"""Shopping malls modelled by hand from reference photos. OpenStreetMap often maps a mall as stacked pieces; their outlines are kept as the plan,
while heights, colours and skins follow the photos. Each function gets a Site (see worship.py) and the outlines of the pieces, by OSM id."""
import json
import math
import numpy as np
import shapely
from common import WORK
from faith import muted, tone
from shapes import _beam, _cap, _edges, _lathe, _quad, _solid, _wall
from worship import Site

MASONRY, BLANK = 1 << 29, 1 << 31            # flags on a wall colour for the renderer: small windows in a solid wall, or no windows
WHITE, STEEL, DARK, GREEN = 0xecebe7, 0xc9cdcf, 0x3c4246, 0x7fa25a
SITES = {}


def clean(g, tol=.15): g = shapely.simplify(shapely.make_valid(g), tol); return max(shapely.get_parts(g), key=shapely.area)
def smooth(g, r): return clean(shapely.buffer(shapely.buffer(shapely.buffer(g, -r), 2 * r), -r), .12)
def bush(x, y, z, r, h, n): return _lathe(x, y, [(r * .8, 0), (r, h * .4), (r * .6, h * .85), (0, h)], z, n)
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
    """A stepped tower of deep blue mirror glass over blue glass, with a folded silver front that comes down to the street in points and a tent of leaning glass at the west corner."""
    pod = clean(p['w539763824'], .2); silver, dark, pane = 0xb9bdc1, 0xa3a8ad, 0x7f9bab; s.lit(pod, 0, 22, 0x3a6795, 18, 0xa4a3a0); s.panels(pod, 6, 21.6, 2.6, 3., (0x35618f, 0x3e6e9e, 0x2f5785), .12, .8)
    s.band(pod, 5.4, 7., 1., 0xd9dcde); V = lambda x, o, h: (*s.at(x, 1, 0, o), s.z + h); tri = lambda c, *t: s.add(c, [t], 20.)
    X = (-.62, -.42, -.2, .02, .24, .42, .58); hi, mid, lo = [[(x, o, h) for x, (o, h) in zip(X, r)] for r in (((.5, 25), (0, 23.4), (.6, 24.4), (0, 23.2), (.8, 25), (.2, 23.6), (.8, 27.5)), ((3.4, 19.5), (2.2, 18.2), (3.2, 19), (2.4, 18.2), (3.6, 19.4), (2.6, 18), (3.6, 19)), ((1.6, 14), (2.6, 12.2), (1.4, 13.8), (2.4, 13), (1.2, 13.6), (2.6, 12.4), (1.2, 14)))]
    for r0, r1, a, b in ((mid, hi, silver, 0xc6cacd), (lo, mid, dark, silver)):
        for i in range(6): tri(a if i % 2 else b, V(*r0[i]), V(*r0[i + 1]), V(*r1[i])); tri(b if i % 2 else a, V(*r0[i + 1]), V(*r1[i + 1]), V(*r1[i]))
    for i in range(6): tri(dark, V(X[i], -1, 24), V(*hi[i]), V(*hi[i + 1])); tri(dark, V(X[i], -1, 24), V(*hi[i + 1]), V(X[i + 1], -1, 24)); tri(pane, V(X[i], .6, 6), V(X[i + 1], .6, 6), V(X[i + 1], .6, 14)); tri(pane, V(X[i], .6, 6), V(X[i + 1], .6, 14), V(X[i], .6, 14))
    for x, w in ((-.5, .13), (.5, .1)): a, b, c, d = V(x - w, 1.6, 14.5), V(x + w, 2.4, 13), V(x + .01, 3.4, 0), V(x + .01, .6, 0); tri(silver, a, c, b); tri(dark, a, d, c); tri(dark, c, d, b)      # points that reach the ground
    W = [s.at(x, y, dx, dy) for x, y, dx, dy in ((.58, 1, 0, 2), (.72, 1, 0, 4.5), (.86, 1, 0, 3), (1, 1, 3.5, 3.5), (1, .6, 4, 0), (1, .2, 2, 0))]; I = [s.at(x, y) for x, y in ((.58, .9), (.72, .8), (.86, .7), (.9, .6), (.9, .4), (.9, .2))]
    foot, wide, peak = (5.5, 6.5, 5.5, 6, 6.5, 5.5), (13, 11, 14, 11.5, 13, 11), (22.5, 26, 23, 28.5, 24, 22); P = lambda q, h: (*q, s.z + h)
    for i in range(5):
        a, b, m = W[i], W[i + 1], (W[i] + W[i + 1]) / 2; out = np.array([(b - a)[1], -(b - a)[0]]) / np.hypot(*(b - a)); out = out if out @ (m - (I[i] + I[i + 1]) / 2) > 0 else -out; k = m + out * 2.4
        for u, v, w in ((P(a, foot[i]), P(b, foot[i + 1]), P(k, wide[i])), (P(b, foot[i + 1]), P(b * .5 + I[i + 1] * .5, peak[i + 1] - 1), P(k, wide[i])), (P(b * .5 + I[i + 1] * .5, peak[i + 1] - 1), P(a * .5 + I[i] * .5, peak[i] - 1), P(k, wide[i])), (P(a * .5 + I[i] * .5, peak[i] - 1), P(a, foot[i]), P(k, wide[i]))): tri(int(s.rng.choice((0x8fa8b5, 0x7d98a6, 0x9db4bf))), u, v, w); s.add(0xd5d9db, _beam(u, v, .3) + _beam(v, w, .22), 10.)
        t0, t1 = P(a * .7 + I[i] * .3, peak[i]), P(b * .7 + I[i + 1] * .3, peak[i + 1]); tri(silver, t0, t1, P(I[i], 21)); tri(dark, t1, P(I[i + 1], 21), P(I[i], 21)); s.add(0xd5d9db, _beam(P(a, 0), P(a, foot[i]), .5), 10.)
    for o, a, b in (('w539763823', 22, 57), ('w539763822', 57, 64), ('w539763821', 64, 71)): g = clean(p[o], .1); s.lit(g, a, b, 0x2f679c, 18, 0x7d8e98); s.panels(g, a + .4, b - .2, 2.6, 3.9, (0x33699b, 0x3c78a9, 0x2b5c8c, 0x4387b0, 0x337f9c), .12, .72, .16)
    s.band(clean(p['w539763821'], .1), 70.4, 71.4, .1, 0x5c86a8)


def plaza_singapura(s, p):
    """White ribbons that wave across a dark glass front and pinch it into eye shapes, a cream block behind, a spiral car ramp, and the banded green glass wing in front."""
    old, wing = clean(p['w372072125'], .2), clean(p['w372072104'], .2); cream, white = 0xe6e0d0, 0xeeeeea; R = np.array([29298., 31481.]); ramp = shapely.Point(R).buffer(12.5, quad_segs=6); body = clean(shapely.difference(old, ramp.buffer(1.5)), .2)
    e = max(((a, b) for a, b in _edges(body)), key=lambda q: (q[1] - q[0]) @ np.array([.94, -.33]) if 40 < np.hypot(*(q[1] - q[0])) < 90 else -1e9); L = np.hypot(*(e[1] - e[0])); t = (e[1] - e[0]) / L; n = np.array([t[1], -t[0]])
    s.lit(body, 0, 32, cream, 8, 0xbdb9ae); s.band(body, 6., 7.4, .3, 0xb98973)
    for a, b, o in s.run(body, 7.5, lambda m, k: k @ n < .7): s.add(cream, _beam((*(a + o * .3), s.z + 7), (*(a + o * .3), s.z + 32), 1.1), 14.)
    f = lambda u, h, o: (*(e[0] + t * u + n * o), s.z + h); N = 48; U = np.linspace(-1.5, L + 1.5, N + 1); s.add(0x55636f, _quad(f(0, 7, .8), f(L, 7, .8), f(L, 33, .8), f(0, 33, .8)))
    for u in np.arange(2., L, 2.4): s.add(0x74838e, _beam(f(u, 7, .85), f(u, 33, .85), .16), 6.)
    for h in np.arange(9., 33, 2.4): s.add(0x74838e, _beam(f(0, h, .85), f(L, h, .85), .16), 6.)
    wave = lambda u, k: 9. + 6.6 * k + 2.9 * math.sin(2 * math.pi * u / 34 + math.pi * k + .6)
    for k in range(4):                                                                 # ribbons, thicker where two of them meet
        for a, b in zip(U[:-1], U[1:]): s.add(white, _quad(f(a, wave(a, k) - .9, 2.6), f(b, wave(b, k) - .9, 2.6), f(b, wave(b, k) + .9, 2.6), f(a, wave(a, k) + .9, 2.6)) + _quad(f(a, wave(a, k) + .9, 2.6), f(b, wave(b, k) + .9, 2.6), f(b, wave(b, k) + .9, .8), f(a, wave(a, k) + .9, .8)) + _quad(f(a, wave(a, k) - .9, .8), f(b, wave(b, k) - .9, .8), f(b, wave(b, k) - .9, 2.6), f(a, wave(a, k) - .9, 2.6)), 26.)
    for a, b in zip(U[:-1], U[1:]): s.add(white, _quad(f(a, wave(a, 3), 2.5), f(b, wave(b, 3), 2.5), f(b, 35.5, 2.5), f(a, 35.5, 2.5)) + _quad(f(a, 35.5, 2.5), f(b, 35.5, 2.5), f(b, 35.5, -3), f(a, 35.5, -3)) + _quad(f(b, 31.8, -3), f(a, 31.8, -3), f(a, 35.5, -3), f(b, 35.5, -3)))
    s.add(white, _quad(f(-1, 6.6, 0), f(L + 1, 6.6, 0), f(L + 1, 6.9, 6), f(-1, 6.9, 6)) + _quad(f(-1, 6.1, 6), f(L + 1, 6.1, 6), f(L + 1, 6.9, 6), f(-1, 6.9, 6)))
    s.box(shapely.Point(R).buffer(8), 0, 30, 0x6f7173)                                         # the ramp
    for k in range(8): h = 3.4 * k; s.add(0xd2d1cb, _wall(ramp, s.z + h, s.z + h + 1.5) + _cap(ramp, s.z + h + 1.5) + _cap(ramp, s.z + h), 40.)
    s.box(ramp, 27, 31, 0xc4b3a2, 0xb0aea6); s.add(0xe4e4df, _wall(ramp, s.z + 32, s.z + 32.6) + _wall(ramp, s.z + 33.2, s.z + 33.8), 14.)
    s.lit(grow(wing, -.7), 0, 41, 0x55807a, 10, 0xb9b8ae)
    for k in range(10): h = 4 + 4 * k; s.band(wing, h - .5, h + .5, .2, 0xe2dcca, 30.)
    s.band(wing, 38., 42.5, -.2, 0xd9d3c2)


def paragon(s, p):
    """Dark faceted metal behind glass shop boxes that stand out in different colours, and a round glass entrance under a broad curved canopy on leaning columns."""
    g = clean(s.geom, .3); road = lambda m, n: n @ s.f > .6; q = shapely.get_coordinates(shapely.shortest_line(shapely.Point(28232., 31725.), g))[1]; hall = shapely.Point(q - s.f * 6).buffer(17, quad_segs=8)
    s.lit(grow(g, -.2), 0, 24, 0x6b7178, 8, 0xb6b4ac); s.panels(g, 6, 24, 3., 3., (0x5d6269, 0x72777e, 0x656a72, 0x7d8289), .16, 1., .1, tri=True); s.slab(grow(g, 1.4), 5.8, 0xa58f74, .8); s.lit(clean(shapely.difference(grow(g, -7), hall.buffer(9))), 24, 31, 0x5f7f9b, 8, 0xb9b8b2)
    away = lambda m: not hall.buffer(5).contains(shapely.Point(m)); runs = [r for r in s.run(g, 13., lambda m, n: road(m, n) and away(m)) if np.hypot(*(r[1] - r[0])) > 8]
    for i, (a, b, n) in enumerate(runs):                                               # the shop boxes
        t = (b - a) / np.hypot(*(b - a)); c, d = a + t * .9, b - t * .9; k = 2.2 + 1.2 * (i % 2); hi = (21.5, 19, 22.8, 20.2)[i % 4]; col = (0xe6d8b4, 0xb98f5e, 0x35506e, 0xd9dcdc, 0x7a5a3c, 0x3b3d42)[i % 6]; box = clean(shapely.Polygon([d, c, c + n * k, d + n * k]), .01)
        s.box(box, 6, hi, col); s.panels(box, 6.3, hi - .3, 2.6, 3.4, [col, *(int(sum(min(255, max(0, (col >> v & 255) + e)) << v for v in (0, 8, 16))) for e in (-14, 16))], .1, .85, .14); m = (c + d) / 2 + n * (k + .16); w = 3.; s.add(0x51636f, _quad(*[(*(m + t * u), s.z + h) for u, h in ((-w, 8), (w, 8), (w, 13), (-w, 13))]))
    drum = clean(shapely.intersection(hall, shapely.buffer(g, 9)), .05); s.lit(drum, 0, 21, 0x86a0a8, 8); roof = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(q - s.f * 1.5).buffer(1, quad_segs=9), 25, 15), math.degrees(math.atan2(s.r[1], s.r[0])))
    s.panels(drum, 6, 20.6, 2.4, 2.9, (0x93adb5, 0x86a1aa, 0xa3bbc2), .1, .8); s.slab(roof, 23.4, 0xd9cfbe, .7, 0xc9c8c2); s.add(0xe3d9c6, _cap(shapely.affinity.scale(roof, .8, .8), s.z + 22.2) + [x for a, b, c, d in zip(*(lambda A, B: (A[:-1], A[1:], B[1:], B[:-1]))(shapely.get_coordinates(shapely.affinity.scale(roof, .8, .8)), shapely.get_coordinates(roof))) for x in _quad((*a, s.z + 22.2), (*b, s.z + 22.2), (*c, s.z + 22.8), (*d, s.z + 22.8))])
    for u in (-17, -9, 9, 17): b = q + s.r * u + s.f * (9.5 - abs(u) * .12); s.add(0xb9bcbd, _beam((*b, s.z), (*(b - s.f * 1.5 - s.r * u * .12), s.z + 22.4), .7))


def somerset_313(s, p):
    """Pale patterned glass panels over a dark frame, a dark metal side wall, and a front that rises to a point at the corner."""
    g = clean(p['w1344795078'], .2); road = lambda m, n: n @ s.f > .55; s.lit(grow(g, -.6), 0, 40, 0x6f7c84, 9, 0xa9acad); s.panels(g, 8, 40, 3., 3.6, (0xc3cbcf, 0xd0d7da, 0xb2bcc1, 0xdde2e3), .1, .86, .22, road); s.panels(g, 6, 40, 5., 4., (0x62676b, 0x6a6f73, 0x5b6064), .1, 1., .1, lambda m, n: not road(m, n)); s.cols(g, 0, 8, 8., .55, 0xd5d8d9, .3, road)
    r = [(a, b, n) for a, b, n in s.run(g, 4., road)]; L = sum(np.hypot(*(b - a)) for a, b, _ in r); u = 0.; x = lambda q: ((q - s.c) @ s.r + s.A) / (2 * s.A); rise = lambda q: 40 + 8 * max(0., 1 - x(q) * 1.5) ** 1.3
    for a, b, n in r: s.add(0xb9c2c6, _quad((*a, s.z + 39.8), (*b, s.z + 39.8), (*b, s.z + rise(b)), (*a, s.z + rise(a)))); s.add(0x62676b, _quad((*(b - n * .5), s.z + 39.8), (*(a - n * .5), s.z + 39.8), (*(a - n * .5), s.z + rise(a)), (*(b - n * .5), s.z + rise(b))))
    for o in ('w256974411', 'w1344795079'): h = {'w256974411': 8, 'w1344795079': 20}[o]; s.lit(clean(p[o]), 0, h, 0x7e888d, 9)


def orchard_gateway(s, p):
    """Dark glass towers with thin silver lines at every floor, joined by a round green glass bridge that crosses Orchard Road."""
    G = lambda k: clean(p['w13447944' + k], .15)
    for k, h, f in (('78', 91, 23), ('79', 78, 20), ('80', 78, 20), ('81', 51, 13), ('82', 37, 9), ('83', 37, 9)):
        g = G(k); s.lit(g, 0, h, 0x3f4f5a if k != '82' else 0x59666d, f, 0xa6a8a8)
        for j in range(3, f + 1): s.band(g, h * j / f - .35, h * j / f, .25, 0xaeb6ba, 30.)
    d = s.f; a = np.array([28628., 31498.]); b = a + d * 58; r = 3.4; t = np.array([-d[1], d[0]]); ring = lambda q, k: [(*(q + t * r * math.cos(v)), s.z + 15.5 + r * math.sin(v)) for v in np.linspace(0, 2 * math.pi, 17)[:-1]]
    for i in range(20):
        A, B = ring(a + d * 2.9 * i, 0), ring(a + d * 2.9 * (i + 1), 0); s.add(0x5f8a7c if i % 2 else 0x6a9587, [x for j in range(16) for x in _quad(A[j], A[(j + 1) % 16], B[(j + 1) % 16], B[j])], 30.); s.add(0xc9d2cf, [x for j in range(16) for x in _beam(A[j], A[(j + 1) % 16], .16)], 7.)
    s.add(0x4e7568, [(A0, C0, D0) for q in (b,) for C in (ring(q, 0),) for A0, C0, D0 in zip([(*q, s.z + 15.5)] * 16, C, C[1:] + C[:1])]); s.add(0xc7cbca, _beam((*(b - d * 1.5), s.z), (*(b - d * 1.5), s.z + 12.4), 1.4))


def clarke_central(s, p):
    """A glass podium that ends in a round drum by the river, with a white lattice round its top and tall white columns, under towers of blue glass."""
    for o, h in (('w325903782', 85), ('w325903783', 85), ('w325903784', 40), ('w325903781', 24)): t = clean(p[o], .15); s.lit(t, 20, h, 0x5f8db5, h // 4, 0xb4b8ba); s.panels(t, 20.5, h - .3, 3., 4., (0x6796be, 0x5b88b0, 0x77a4c8, 0x527da4), .1, .75, .14); s.band(t, h - .6, h + .8, .1, 0xaebfca)
    g = clean(s.geom, .3); s.lit(grow(g, -1.6), 0, 20, 0x5f8684, 10, 0xcfd3c4); lat = lambda m, n: (m - s.c) @ np.array([.7, .7]) > 5; s.slab(g, 6.2, 0xe2e4e2, .7); s.slab(grow(g, .6), 21., 0xe2e4e2, .9, 0xd3d7c8); s.band(g, 11.6, 12.4, .1, 0xe2e4e2)
    s.panels(g, 12.6, 19.8, 1.7, 1.45, (0xe9ebe8, 0xdfe2df), .05, .72, .5, lat); s.panels(g, 6.6, 19.6, 2.8, 3.1, (0x7fa0a8, 0x8daeb5, 0x7294a0), -.6, .85, .14, lambda m, n: not lat(m, n)); s.cols(g, 0, 20, 9., .6, 0xeceeec, -.5, lat)


def golden_mile(s, p):
    """Terraced flats that lean back from the sea side, a tall bare slab on the road side with yellow stair pods and columns, and grey end towers with a yellow star."""
    K = lambda a: clean(p['w4271334' + a], .1); white, grey, yellow, brown = 0xe2dfd8, 0x9c9a96, 0xd9a02c, 0x6d5f57; pod = max((clean(v, .2) for v in p.values()), key=shapely.area); s.lit(pod, 0, 13.6, brown, 4, 0xa59c93); s.band(pod, 11.6, 13., .25, yellow); s.band(pod, 13., 14.2, .25, brown)
    for a, b, n in s.run(pod, 6., lambda m, n: abs(n @ s.f) > .7): c = (a + b) / 2; t = (b - a) / np.hypot(*(b - a)); s.add(0xcfcac0, [(tuple((*(c + n * .2), s.z + 9.2)), *((*(c + n * .2 + t * 1.3 * math.cos(v)), s.z + 9.2 + 1.3 * math.sin(v)) for v in (w, w + .5236))) for w in np.arange(12) * .5236], 10.)
    top = {'52': 20, '61': 23, '55': 27, '59': 30, '54': 34, '60': 37, '56': 40, '57': 44, '53': 47, '58': 51}
    for k, h in top.items():                                                           # one terrace a floor: glass behind, white parapet, plants
        g = K(k); s.lit(grow(g, -.2), 14, h, 0x8b8378, 12, 0xb7b1a6); f = lambda m, n: n @ s.f < -.7; s.slab(grow(g, .3), h + .1, white, .6)
        for a, b, n in s.run(grow(g, .3), 8., f):
            s.add(white, _quad((*a, s.z + h), (*b, s.z + h), (*b, s.z + h + 1.), (*a, s.z + h + 1.))); s.add(white, _beam((*a, s.z + h - 2.8), (*(a - n * 1.5), s.z + h + .2), .35), 14.)
            if s.rng.random() < .6: c = a + (b - a) * s.rng.uniform(.2, .8); s.add(0x5f8a4b, bush(*(c - n * .7), s.z + h + .8, s.rng.uniform(.6, 1.1), .7, 5), 8.)
    g = K('62'); road = lambda m, n: n @ s.f > .7; s.lit(grow(g, -2.4), 14, 50, 0x857d73, 12, 0xb7b1a6); s.lit(g, 14, 30, white, 5, 0xb7b1a6)
    for h in (17.4, 20.6, 23.8, 27, 30.2): s.band(g, h - .9, h, .35, white, 26.)
    for h in (33.5, 37, 40.5, 44): s.slab(grow(g, -1.2), h, white, .5)
    s.box(g, 48, 57, 0xc9c4ba, 0xb7b1a6); s.band(g, 56.2, 57.2, .15, yellow)
    for i, (a, b, n) in enumerate(s.run(g, 6.2, road)):
        s.add(yellow, _beam((*(a - n * .4), s.z + 30), (*(a - n * .4), s.z + 48), .7)); c = (a + b) / 2 + n * .12; t = (b - a) / np.hypot(*(b - a)); s.add(0x4c5052, [((*c, s.z + 53.4), *((*(c + t * 1.1 * math.cos(v)), s.z + 53.4 + 1.1 * math.sin(v)) for v in (w, w + .628))) for w in np.arange(10) * .628], 10.)
        if i % 4 == 2:
            for j in range(4): q = a - n * (.2 + j * .5) + t * j * 1.4; s.add(yellow, _solid(shapely.Polygon([q - t * 1.5 - n, q + t * 1.5 - n, q + t * 1.5 + n * (2.4 - j * .5), q - t * 1.5 + n * (2.4 - j * .5)][::-1]), s.z + 46.5 - j * 3.4, s.z + 51 - j * 3.4))
    for o, h in (('w1077996306', 61), ('w1077996307', 64)):
        if o not in p: continue
        g = clean(p[o], .1); s.box(g, 0, h, grey, 0x8c8a86)
        for a, b, n in s.run(g, 99.):
            if np.hypot(*(b - a)) < 6: continue
            c = (a + b) / 2 + n * .2; t = (b - a) / np.hypot(*(b - a)); s.add(yellow, [x for v in np.arange(5) * 1.2566 + 1.5708 for x in _beam((*(c + t * .9 * math.cos(v)), s.z + h - 6 + .9 * math.sin(v)), (*(c + t * 2.5 * math.cos(v)), s.z + h - 6 + 2.5 * math.sin(v)), .8)], 14.)


def peoples_park(s, p):
    """A red slab block of flats with white service towers up one side, a white crown with round holes, big white signs on the end wall, over a red podium. Repainted from yellow and green in 2025."""
    red, dark, white = 0xc8322b, 0xa92a25, 0xeceae6; pod, g = clean(p['w699177556'], .3), clean(p['w326926558'], .1); s.lit(grow(pod, -.4), 0, 14, dark, 4, 0xb9b3aa); s.panels(pod, 5.4, 14.6, 6., 9.2, (red, 0xc42f29), .15, 1., .06); s.band(pod, 13.2, 14.2, .25, white)
    e = _edges(g); long = max(e, key=lambda q: np.hypot(*(q[1] - q[0]))); t = (long[1] - long[0]) / np.hypot(*(long[1] - long[0])); t = t if t[0] > 0 else -t; n = np.array([t[1], -t[0]]); n = n if n[0] < 0 else -n; c = np.array(g.centroid.coords[0]); q = shapely.get_coordinates(g) - c; A, D = abs(q @ t).max(), abs(q @ n).max()      # t runs to the south-east end, n faces south-west
    s.lit(grow(g, -3), 14, 24, 0xb8b2aa, 3); s.lit(g, 22, 94, red | MASONRY, 24, 0xb9b3aa); s.add(dark, _cap(g, s.z + 22)); f = lambda u, v, h: (*(c + t * u + n * v), s.z + h)
    for h in np.arange(25, 94, 3.): s.band(g, h - .35, h + .35, .3, red, 26.)
    s.box(grow(g, .5), 94, 102, white, 0xc9c5bd); s.band(grow(g, .5), 101.4, 102.6, .1, red)
    hole = lambda u, v, h, r, col, side=1: s.add(col, [(f(u, v, h), f(u + r * math.cos(w), v, h + r * math.sin(w)), f(u + r * math.cos(w + .5236), v, h + r * math.sin(w + .5236))) for w in np.arange(12) * .5236], 14.)
    for u in np.linspace(-A + 4, A - 4, 12): [hole(u, v * (D + .66), 98, 1.5, 0x4c5052) for v in (-1, 1)]
    for u in np.linspace(-A + 7, A - 16, 5): sq = shapely.Point(c + t * u + n * (D + 2.)).buffer(2.6, quad_segs=3); s.box(sq, 0, 103, white); s.box(shapely.Point(c + t * u + n * (D + 2.)).buffer(1.9, quad_segs=4), 103, 107, red); s.add(0x55595b, [x for h in range(26, 100, 3) for x in _quad(f(u - .5, D + 4.65, h), f(u + .5, D + 4.65, h), f(u + .5, D + 4.65, h + 1.6), f(u - .5, D + 4.65, h + 1.6))], 8.)
    hole(0, -D - .4, 58, 17, white); [s.add(red, _quad(f(-17, -D - .45, h), f(17, -D - .45, h), f(17, -D - .45, h + 1.3), f(-17, -D - .45, h + 1.3)), 20.) for h in range(43, 75, 3)]      # the round emblem on the long wall
    E = A + .5; sign = lambda pts, h: [s.add(white, _beam(f(E, -x0 * .62, h + y0), f(E, -x1 * .62, h + y1), .85), 24.) for x0, y0, x1, y1 in pts]; s.box(clean(shapely.Polygon([c + t * u + n * v for u, v in ((A - .3, -D), (A + .35, -D), (A + .35, D), (A - .3, D))]), .01), 24, 94, red)
    s.add(white, [(f(E, 0, 86), f(E, 2.6 * math.cos(w), 86 + 2.6 * math.sin(w)), f(E, 2.6 * math.cos(w + .5236), 86 + 2.6 * math.sin(w + .5236))) for w in np.arange(12) * .5236]); sign([(-5, 84, -2, 80.5), (-2, 80.5, 2, 80.5), (2, 80.5, 5, 84)], 0)
    gem = [(-5, 3.6, -2, 3.6), (-5, .6, -2, .6), (-5, -3, -2, -2.2), (-3.5, 3.6, -3.5, -2.8)]                       # the three characters of its Chinese name, in simple strokes
    sign(gem + [(2, 4.4, -1, 1.4), (2, 4.4, 5, 1.4), (3, 1.6, 0, -.4), (3.4, -.4, 0, -2.4), (4, -2, 0, -4.4)], 70); sign(gem + [(0, 3.4, 4, 3.4), (-1, .8, 5, .8), (2, 4.6, 2, -4.4), (2, .8, -1, -3), (2, .8, 5, -3)], 54); sign([(-5, 1.6, -2, 1.6), (-3.5, 4, -3.5, -2.6), (-5, -3, -2, -2), (2, 4.6, 2, 3), (-1, 2.4, 5, 2.4), (1.2, 2.4, -1, -4.2), (1, -.4, 4, -.4), (4, -.4, 3.4, -4.2)], 38)
    for h in (30, 46, 62, 78): s.add(0x3d3a38, _quad(f(E - .1, D, h), f(E - .1, -D, h), f(E - .1, -D, h + .5), f(E - .1, D, h + .5)), 14.)


def funan(s, p):
    """Folded bronze-red panels in two broad bands over shopfronts, pale glass office blocks on top, and gardens on the roofs."""
    K = lambda k: clean(p['w6991756' + k] if k != '99' else p['w699175599'], .2); base, up = K('05'), K('02'); red = (0x9d5b45, 0xa9664e, 0x8f503c, 0xb27058); s.lit(grow(base, -1.4), 0, 12, 0x6d6a66, 9, 0x8ea66b); s.panels(base, 5.4, 12., 3.4, 2.2, red, .5, 1., .08, tri=True); s.slab(base, 5.4, 0x5d4a42, .5)
    s.lit(up, 10, 20, 0x7b7672, 9, 0x8ea66b); s.panels(up, 12.6, 19, 3.4, 2.1, red, .5, 1., .08, tri=True); s.band(up, 19., 20.2, .9, 0x7d4735)
    for k, h in (('00', 42), ('01', 42), ('06', 42), ('99', 35), ('03', 35)):
        g = K(k); s.lit(grow(g, -.1), 20 if k != '06' else 0, h, 0xaebcc4, 11, 0x86a263); s.panels(g, 21 if k != '06' else 13, h - .6, 2.8, 4., (0xbccad1, 0xc9d5da, 0xafbec6, 0xa3b5bf), .08, .8, .12); s.band(g, h - .4, h + .9, .2, 0xd6d9d8)
        for _ in range(int(g.area / 60)):                                               # trees on the roof
            a, b, c, d = g.bounds; q = (s.rng.uniform(a, c), s.rng.uniform(b, d))
            if grow(g, -2).contains(shapely.Point(q)): s.add(0x5d8a48, bush(*q, s.z + h, s.rng.uniform(1.2, 2.2), 2.2, 6), 12.)
    s.slab(K('04'), 11, 0xc9c3ba, .8)


def mustafa(s, p):
    """Cream walls with rows of arched green windows over dark granite bays, and a green awning along the street."""
    g = clean(s.geom, .2); cream, stone, green = 0xe6dfcc, 0x4a4645, 0x1f6b52; s.box(g, 0, 21, cream, 0xb9b5aa); street = lambda m, n: abs(n @ s.f) > .7
    for a, b, n in s.run(g, 5., street):
        t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2; f = lambda u, h, o=.2: (*(m + t * u + n * o), s.z + h); w = np.hypot(*(b - a)) / 2
        s.add(0x33434f, _quad(f(-w + .4, 4.8), f(w - .4, 4.8), f(w - .4, 12), f(-w + .4, 12))); s.add(stone, _beam(f(-w, 0, .3), f(-w, 12.4, .3), 1.)); s.add(0x5b6e78, _quad(f(-w + .4, .3), f(w - .4, .3), f(w - .4, 3.6), f(-w + .4, 3.6)))
        for h in (13.6, 17.2): s.add(green, s._opening(lambda u, y: f(u, y), .75, h, h + 2.6, 'arch'), 8.)
        s.add(green, _quad(f(-w, 3.4, 3.), f(w, 3.4, 3.), f(w, 4.8, .2), f(-w, 4.8, .2)) + _quad(f(-w, 2.8, 3.), f(w, 2.8, 3.), f(w, 3.4, 3.), f(-w, 3.4, 3.)), 24.)
    s.band(g, 12.2, 13., .7, stone); s.band(g, 16.4, 16.8, .15, 0xd5cdb8); s.band(g, 20.6, 21.8, .7, cream)


#: bearing the front faces, height, storeys (0 where not known), year opened, shape
MODELS = {'w46515799': (28., 88., 0, 1993, ngee_ann), 'w231917869': (28., 30., 0, 2009, ion), 'w46671408': (180., 28., 0, 2006, vivocity), 'w172518499': (242., 22.4, 5, 1982, tangs),
          'w160969934': (242., 89., 0, 1982, marriott), 'w48031573': (132., 38., 0, 2009, bugis_plus), 'w41889999': (15., 47.5, 0, 2009, orchard_central),
          'w104352121': (100., 49., 0, 2012, star_vista), 'w39487263': (210., 30., 0, 1986, raffles_city), 'w172518503': (28., 71., 0, 1986, wisma), 'w539767937': (200., 42.5, 0, 1974, plaza_singapura), 'w172518496': (208., 31., 0, 1998, paragon),
          'w52236347': (18., 48., 0, 2009, somerset_313), 'w182822197': (14., 91., 0, 2014, orchard_gateway), 'w1075237479': (45., 85.8, 25, 2007, clarke_central), 'r14347771': (322., 64., 16, 1973, golden_mile), 'w44414589': (222., 107., 31, 1973, peoples_park),
          'w432515092': (120., 42.9, 0, 2019, funan), 'w47198841': (225., 21.8, 0, 0, mustafa), 'w178437069': (225., 21.8, 0, 0, mustafa)}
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
