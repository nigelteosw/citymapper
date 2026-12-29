"""Shopping malls modelled by hand from reference photos. OpenStreetMap often maps a mall as stacked pieces; their outlines are kept as the plan,
while heights, colours and skins follow the photos. Each function gets a Site (see worship.py) and the outlines of the pieces, by OSM id."""
import json
import math
import numpy as np
import shapely
from common import WORK
from models.faith import muted, tone
from models.shapes import _beam, _cap, _edges, _lathe, _quad, _solid, _wall
from models.worship import Site

MASONRY, BLANK = 1 << 29, 1 << 31            # flags on a wall colour for the renderer: small windows in a solid wall, or no windows
WHITE, STEEL, DARK, GREEN = 0xecebe7, 0xc9cdcf, 0x3c4246, 0x7fa25a
SITES = {}


def clean(g, tol=.15): g = shapely.simplify(shapely.make_valid(g), tol); return max(shapely.get_parts(g), key=shapely.area)
def smooth(g, r): return clean(shapely.buffer(shapely.buffer(shapely.buffer(g, -r), 2 * r), -r), .12)
def cut(g, *box): return clean(shapely.intersection(g, shapely.box(*box)), .1)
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


def cathay(s, p):
    """The curved 1939 cinema front in beige stone, kept at the corner, with a high curve of clear glass behind it and flats in a silver frame above."""
    g = clean(s.geom, .3); stone, pale = 0xcbc0b0, 0xd8cfc1; street = lambda m, n: n @ s.f > .1; s.lit(grow(g, -1.), 0, 34, 0x86a7b0, 9, 0xb4b8b8)
    s.panels(g, 5, 33, 3.4, 3.5, (0x9dbac2, 0x8eadb7, 0xaac4ca, 0x86a6b0), -.5, .9, .14, street); s.panels(g, 0, 33, 6., 5.5, (0xb9bfc1, 0xc6cbcc), -.6, 1., .08, lambda m, n: not street(m, n)); s.cols(g, 0, 6, 8., .6, 0xcfd3d4, .8, street); s.slab(g, 34.4, 0xc3c8ca, .9)
    f = cut(g, 29594, 31270, 29650, 31306); s.box(grow(f, 1.6), 0, 17, stone, pale)             # the old front: rounded balconies and a tall centre with fins
    for h, k in ((5.6, 2.6), (10.4, 2.6), (15.2, 2.4)): s.band(grow(f, 1.6), h, h + 2.1, k - 1.4, pale, 20.)
    s.windows(grow(f, 1.7), 8.1, 10., 1.6, 2.2, 0x55636a, 'square'); s.windows(grow(f, 1.7), 13., 14.8, 1.6, 2.2, 0x55636a, 'square')
    c = np.array([29629., 31281.]); d = np.array([.42, -.91]); t = np.array([.91, .42]); q = lambda u, v: c + t * u + d * v; pyl = lambda w, a, b: shapely.Polygon([q(-w, a), q(-w, b), q(w, b), q(w, a)])
    for w, h, b in ((8.5, 19.5, 3.4), (6., 22., 4.), (3.6, 24.5, 4.6)): s.box(shapely.geometry.polygon.orient(pyl(w, -5, b)), 0, h, stone, pale)
    for u in (-5, -2.6, 2.6, 5): s.add(0x59676c, _quad((*q(u - .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 8), (*q(u + .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 8), (*q(u + .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 18.5), (*q(u - .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 18.5)))
    s.box(shapely.geometry.polygon.orient(pyl(.9, 4.4, 5.8)), 10, 26.5, 0xeef0f0); s.slab(shapely.geometry.polygon.orient(pyl(8.5, 2, 8)), 6, pale, 1.1)
    w = clean(p['w429681826'], .3); s.lit(w, 33, 57, 0x6f8b9a, 8, 0xb7bbbc); s.slab(grow(w, 1.2), 58.5, 0xd6dadb, 1.5)
    for h in range(37, 57, 3): s.band(w, h - .5, h, .5, 0xc9cfd1, 26.)
    for a, b, n in s.run(w, 60., lambda m, n: abs(n @ s.r) > .8): s.add(0xd6dadb, _beam((*(a + n * .5), s.z + 34), (*(a + n * .5), s.z + 58), 1.3))


def lucky_plaza(s, p):
    """A long wall of beige tiles over two floors of dark glass, slits of blue glass, yellow signs, and a white block of flats behind."""
    g = clean(s.geom, .3); tile, dark = 0xc4bcae, 0x37454b; road = lambda m, n: n @ s.f > .6; s.lit(grow(g, -.5), 0, 22, dark, 6, 0xaaa59c); s.box(g, 17.5, 36.5, tile, 0xaaa59c); s.panels(g, 17.6, 28.4, 2.6, 1.8, (0xc8c0b2, 0xc1b9ab, 0xcdc6b9), .08, 1., .1, road)
    for h in (11.2, 5.4): s.band(g, h, h + 1.1, .35, tile)
    s.cols(g, 0, 17.6, 7.5, .75, tile, .2, lambda m, n: True, 4); s.slab(grow(g, 2.6), 5.6, 0xd8d3c8, .6)
    for a, b, n in s.run(g, 9., lambda m, n: True):                                      # two slots of windows near the top
        for h in (29.4, 32.8): s.add(0x3f4d53, _quad((*(a + n * .1), s.z + h), (*(b + n * .1), s.z + h), (*(b + n * .1), s.z + h + 1.5), (*(a + n * .1), s.z + h + 1.5)))
    for u in (-.55, .12, .72): r = [q for q in s.run(g, 3., road)]; a, b, n = min(r, key=lambda q: np.hypot(*((q[0] + q[1]) / 2 - s.at(u, .6)))); t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2; s.box(clean(shapely.Polygon([m - t * 1.3, m - t * 1.3 + n * 1.5, m + t * 1.3 + n * 1.5, m + t * 1.3][::-1]), .01), 18, 35, 0x57a3b8)
    r = [q for q in s.run(g, 3.4, road)]; mid = len(r) // 2
    for i, (a, b, n) in enumerate(r[mid - 5:mid + 6]):                                   # the sign, one plate for each letter
        if i != 5: t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2 + n * .3; s.add(0xe0b52e, _beam((*(m - t * .8), s.z + 21), (*(m - t * .8), s.z + 24.4), .55) + _beam((*(m - t * .8), s.z + (21.2 if i % 2 else 24.2)), (*(m + t * .7), s.z + (21.2 if i % 2 else 24.2)), .5))
    e = clean(p['w319657303'], .2); s.lit(e, 36, 96, 0xe3e3e0 | MASONRY, 20, 0xbcbcb8); [s.band(e, h, h + .4, .1, 0xcfd0ce, 26.) for h in range(42, 96, 6)]; s.box(clean(p['w539763820'], .1), 96, 103, 0xdcdcd8)
    c = s.at(-.45, -.2); s.box(shapely.Polygon([s.P(c, u, v, 0)[:2] for u, v in ((-3, -3), (3, -3), (3, 3), (-3, 3))][::-1]), 36, 46, 0xe0b52e)


def far_east_plaza(s, p):
    """White tiled shopping block with long dark window slots and a yellow sign. The flats above it are mapped as a building of their own."""
    parts = sorted((clean(q, .3) for q in shapely.get_parts(shapely.buffer(shapely.buffer(s.geom, -4, join_style='mitre'), 4, join_style='mitre')) if q.area > 300), key=lambda q: -q.area); white, slot = 0xdedfdd, 0x4c585e; g = parts[0]
    for q, h in zip(parts, (27, 24)):
        s.lit(grow(q, -.6), 0, 10, 0x5d6a70, h // 4, 0xb5b6b3); s.box(q, 9.4, h, white, 0xb5b6b3); s.panels(q, 9.5, h - .2, 3., 2.2, (0xe2e3e1, 0xd8dad8, 0xe8e9e7), .06, 1., .08); s.cols(q, 0, 9.6, 8., .7, white, .2, n=4); s.slab(grow(q, 1.4), 5.6, 0xcfd1cf, .6)
        for a, b, n in s.run(q, 12.):
            for y in (12.6, 17., 21.4): s.add(slot, _quad((*(a + n * .14), s.z + y), (*(b + n * .14), s.z + y), (*(b + n * .14), s.z + y + 1.4), (*(a + n * .14), s.z + y + 1.4)))
    s.slab(clean(shapely.LineString([(28076, 32176), (28104, 32165)]).buffer(2.4, cap_style='flat'), .01), 13, white, 3.)
    r = [q for q in s.run(g, 3.6, lambda m, n: n @ s.f > .8)]; [s.add(0xe3bb22, _beam((*((a + b) / 2 + n * .3 - (b - a) * .25), s.z + 18.4), (*((a + b) / 2 + n * .3 + (b - a) * .2), s.z + (21 if i % 2 else 18.6)), .9)) for i, (a, b, n) in enumerate(r[2:9])]


def mandarin_gallery(s, p):
    """Two floors of bright glass that fold and overhang dark shopfronts, with upright glass fins, a sloping glass canopy, an oval roof over the steps, and the white hotel tower."""
    g = clean(s.geom, .2); road = lambda m, n: n @ s.f > .2; s.lit(grow(g, -2.6), 0, 10, 0x2f3438, 6, 0xb9bcbc); s.lit(grow(g, -.4), 9, 23, 0x8fa9b8, 6, 0xb9bcbc); s.slab(g, 9.6, 0x8d9499, .7); wave = lambda q: 25 + 1.8 * math.sin((q @ s.r) * .13) + 1.1 * math.sin((q @ s.r) * .29 + 1)
    for i, (a, b, n) in enumerate(s.run(g, 2.4, road)):                                  # folded sheets of glass, each one turned a little
        k, j = (.5, 2.3) if i % 2 else (2.3, .5); f = lambda q, o, h: (*(q + n * o), s.z + h); s.add(int(s.rng.choice((0xb4cbd8, 0xa3bfce, 0xc6d8e0, 0x93b1c2, 0x5d7280))), _quad(f(a, k, 10), f(b, j, 10), f(b, j, wave(b)), f(a, k, wave(a)))); s.add(0xdbe5e9, _beam(f(b, j + .5, 10), f(b, j + .5, wave(b) + .8), .22), 14.)
    s.panels(g, 9.6, 23, 4., 4.4, (0xb6bdc1, 0xa8b0b5), .1, 1., .1, lambda m, n: not road(m, n)); s.cols(g, 0, 9.4, 9., .6, 0xc3c8ca, .6, road)
    for a, b, n in s.run(g, 3., road): s.add(0xa9c4c4, _quad((*a, s.z + 8.6), (*b, s.z + 8.6), (*(b + n * 5.5), s.z + 10.6), (*(a + n * 5.5), s.z + 10.6)), 20.); s.add(0x7f888b, _beam((*a, s.z + 8.5), (*(a + n * 5.7), s.z + 10.6), .22), 9.)
    c = s.at(-.12, 1, 0, 1.); e = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(c).buffer(1, quad_segs=9), 14, 6), math.degrees(math.atan2(s.r[1], s.r[0]))); s.slab(e, 16.4, 0xb9bbbc, .8, 0xcfd1d1); [s.add(0xb2b6b8, _beam((*(c + s.r * u + s.f), s.z), (*(c + s.r * u + s.f), s.z + 15.8), 1.)) for u in (-8, 0, 8)]
    t = clean(p['w325793767'], .2); s.lit(t, 22, 110, 0xe9e8e4 | MASONRY, 29, 0xc4c3bf); s.box(grow(t, -4), 110, 115, 0xdedcd7)


def heeren(s, p):
    """A black box with tall lit shop windows and a bronze canopy, remade in 2013, and behind it a blue glass tower that ends in an open white frame."""
    front, back, tw = (clean(p['w155725804' + k], .3) for k in '657'); g = clean(shapely.union(front, back.buffer(.3)), .4); black, bronze = 0x2d2f32, 0x9c7f5d; road = lambda m, n: n @ s.f > .1
    s.lit(grow(g, -.4), 0, 27, 0x4b4f52, 7, 0xa9aaa8); s.panels(g, 7, 27, 4., 5., (black, 0x34373a, 0x292b2e), .1, 1., .06); s.slab(grow(g, .2), 28, black, 1.4, 0xa9aaa8); s.slab(grow(front, 3.2), 7.4, bronze, .9, 0xbba88e)
    for i, (a, b, n) in enumerate(q for q in s.run(front, 7., road)):
        if np.hypot(*(b - a)) < 3: continue
        t = (b - a); s.add(0xb9a77c if i % 3 else 0xcbb98d, _quad(*[(*(a + t * u + n * .3), s.z + h) for u, h in ((.1, 9), (.9, 9), (.9, 20 if i % 2 else 25), (.1, 20 if i % 2 else 25))])); s.add(black, [x for v in (.1, .37, .63, .9) for x in _beam((*(a + t * v + n * .4), s.z + 9), (*(a + t * v + n * .4), s.z + (20 if i % 2 else 25)), .22)], 8.)
    s.cols(front, 0, 7, 7., .45, bronze, -1.6, road); s.lit(tw, 26, 74, 0x7f9aab, 13, 0xb8bcbc); s.panels(tw, 27, 74, 3.4, 3.6, (0x8ca7b7, 0x7f9bac, 0x9bb3c0, 0x748f9f), .08, .55, .16); s.box(grow(tw, -5), 73, 82, 0xaab1b4)
    for h in (74, 78, 82, 86): s.add(0xd9dcdb, [x for a, b in _edges(tw) for x in _beam((*a, s.z + h), (*b, s.z + h), .8)])
    for a, b, n in s.run(tw, 6.): s.add(0xd9dcdb, _beam((*a, s.z + 73.5), (*a, s.z + 86.4), .8))


def centrepoint(s, p):
    """A tall blind box of white ribbed panels over the street, with a dark red canopy, and a lower pale block of shops and flats behind."""
    g = clean(s.geom, .3); front, back = cut(g, 28600, 31400, 28800, 31560), cut(g, 28600, 31560, 28800, 31700); white = 0xe9eae8; s.lit(back, 0, 21, 0xcfcac1, 6, 0xb4b1aa); s.band(back, 20.4, 21.6, .3, 0xdedbd4)
    s.lit(grow(front, -1.4), 0, 9, 0x566168, 7, 0xb8b9b7); s.box(front, 8, 31, white, 0xb8b9b7); s.slab(grow(front, 2.8), 7.6, 0x9a3a34, .7, 0xc9c6c1); s.cols(front, 0, 7.4, 8., .6, white, .8); road = lambda m, n: n @ s.f > .4 or abs(n @ s.r) > .7 and m[1] < 31556
    for a, b, n in s.run(front, 1.5, road): m = (a + b) / 2 + n * .9; s.add(white, _quad((*a, s.z + 8.6), (*m, s.z + 8.6), (*m, s.z + 31), (*a, s.z + 31)), 22.); s.add(0xd9dcdc, _quad((*m, s.z + 8.6), (*b, s.z + 8.6), (*b, s.z + 31), (*m, s.z + 31)), 22.)       # pleats
    for h in (8.2, 16, 23.6, 31): s.band(front, h - .3, h + .3, 1., 0xf1f1ef, 26.)


def bugis_junction(s, p):
    """Warm grey stone with green windows: a stepped office block whose top is a row of open gables, over a low arcade with a pergola."""
    g = clean(s.geom, .3); stone, pale, teal = 0xcfc7b7, 0xe0dacd, 0x5b8478; s.lit(grow(g, -.3), 0, 14, stone, 6, 0xb5afa3); s.band(g, 4.6, 5.6, .5, pale); s.band(g, 13., 14.4, .6, pale); s.windows(g, 7.4, 11.6, 2.6, 2.4, teal, 'square', trim=pale)
    for a, b, n in s.run(g, 5.): s.add(pale, _beam((*(a + n * .4), s.z), (*(a + n * .4), s.z + 13), .9))
    for o, h in (('w427133450', 62), ('w427133463', 55)):
        t = clean(p[o], .3); s.lit(t, 13, h, stone | MASONRY, (h - 13) // 4, 0xb5afa3); s.band(t, h - .8, h + .5, .5, pale)
        for a, b, n in s.run(t, 7.):
            L = np.hypot(*(b - a)); s.add(pale, _beam((*(a + n * .2), s.z + 14), (*(a + n * .2), s.z + h), .8))
            if L > 5: m = (a + b) / 2; q = lambda x, y: (*(x + n * .5), s.z + y); s.add(pale, _beam(q(a, h), q(a, h + 3), .6) + _beam(q(b, h), q(b, h + 3), .6) + _beam(q(a, h + 3), q(m, h + 5.4), .6) + _beam(q(m, h + 5.4), q(b, h + 3), .6))
    if 'w474829915' in p: e = clean(p['w474829915'], .2); s.box(e, 0, 12, stone); s.hip(e, 12, 3, 0xb8664a)


def sim_lim_square(s, p):
    """Four floors of dark blue glass that step out as they rise, held between pale concrete corner towers with red signs."""
    g = clean(s.geom, .3); conc, blue = 0xcdc6b8, 0x2f4a68; s.lit(grow(g, -5), 0, 9, 0x6b6861, 7, 0xaaa69c); s.cols(g, 0, 9, 9., .8, conc, 4.)
    for i, h in enumerate((8, 13, 18, 23)): k = grow(g, -3.6 + i * 1.1); s.lit(k, h, h + 5, blue, 7, 0xaaa69c); s.panels(k, h + .9, h + 4.9, 2.6, 4., (0x35557a, 0x2c4766, 0x3f6188, 0x27405d), .08, 1., .1); s.band(k, h, h + .9, .25, 0x8e9396)
    s.box(grow(g, -.1), 28, 30, conc, 0xaaa69c)
    for c in shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]:
        m = np.array(g.centroid.coords[0]); d = (c - m) / np.hypot(*(c - m)); t = np.array([-d[1], d[0]]); q = lambda u, v: c + t * u + d * v; k = shapely.geometry.polygon.orient(shapely.Polygon([q(0, .4), q(8, -7.6), q(4.6, -11), q(-4.6, -11), q(-8, -7.6)])); s.box(k, 0, 34, conc, 0xb9b3a7)
        for u, v, e in ((3.4, -2.9, 1), (-3.4, -2.9, -1)): n = (d + t * e) / 2 ** .5; f = (t - d * e) / 2 ** .5; b = q(u, v) + n * .25; s.add(0xb8332c, _quad(*[(*(b + f * x * 1.1 * e), s.z + h) for x, h in ((-1, 13), (1, 13), (1, 27), (-1, 27))]) if e < 0 else _quad(*[(*(b + f * x * 1.1), s.z + h) for x, h in ((1, 13), (-1, 13), (-1, 27), (1, 27))])); s.add(0xb8332c, _quad(*[(*(b + f * x * 1.1 * e), s.z + h) for x, h in ((1, 13), (-1, 13), (-1, 27), (1, 27))]))
    r = max(_edges(g), key=lambda q: ((q[0] + q[1]) / 2 - s.c) @ s.f); a, b = r; t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2
    for i in range(-6, 7): s.add(0xc23a30, _beam((*(m + t * i * 1.9), s.z + 30), (*(m + t * i * 1.9), s.z + 32.2), .9))


def overpass(s, R, at):
    """The wide link over Raffles Boulevard: a deep plain white side with a hedge along the top, a dark strip of glass and a flat white roof, on square white columns."""
    x0, x1, y0, y1 = 21., 68.8, -19.6, 14.6; deck = R(x0, x1, y0, y1); low, top = 4.1, 7.1
    s.add(WHITE, _wall(deck, s.z + low, s.z + top)); s.add(0x8f8a82, _cap(deck, s.z + low)); s.add(0xc2bfb7, _cap(deck, s.z + top))
    for y in np.arange(y0 + 4, y1 - 2, 4.8): s.add(0x7d7871, _solid(R(x0 + 1, x1 - 1, y - .3, y + .3), s.z + low - .35, s.z + low + .05), 14.)      # beams across the underside
    s.box(R(x0 + 2.4, x1 - 2.4, y0, y1), top, top + 2., 0x5b5750); s.slab(R(x0 + .9, x1 - .9, y0, y1), top + 2.8, WHITE, .9)
    for x in (x0 + .75, x1 - .75):
        for y in np.arange(y0 + .7, y1 - .7, 1.4): s.add(0x5f8a45 if s.rng.random() < .6 else 0x6f9a50, _solid(R(x - .6, x + .6, y, min(y + 1.4, y1 - .6)), s.z + top, s.z + top + s.rng.uniform(.7, .95)), 18.)
    for y, xs in ((9.4, (22.4, 32.4, 42.2, 52.4, 60., 67.4)), (-17.4, (29.6, 38.8, 48., 57.2, 66.4))):
        for x in xs: q = R(x - .75, x + .75, y - .75, y + .75); s.solid.append(q); s.add(WHITE, _wall(q, s.z - 4.5, s.z + low + .1))


def marina_square(s, p):
    """Long bands of tan slats and white terraces round the shops, and a big outward-leaning box of dark glass over the main door."""
    whole = clean(s.geom, .4); tan = (0xa98f6e, 0xb59b79, 0x9f8565); plan = shapely.geometry.polygon.orient
    o, t, n = np.array([30716.3, 30496.9]), np.array([.867, -.4983]), np.array([.4983, .867]); at = lambda x, y: o + t * x + n * y      # along Raffles Boulevard, and across it to the north
    R = lambda x0, x1, y0, y1: plan(shapely.Polygon([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)])); north = clean(shapely.intersection(whole, R(-40, 110, 14, 130))); g = clean(shapely.difference(whole, R(-40, 110, -19, 130)))
    level = s.z
    for g, s.z in ((north, level - 3.), (g, level)):                                   # the ground falls away across the road
        s.lit(grow(g, -1.6), 0, 6, 0x55626a, 3, 0xc2bfb7); s.box(g, 5.4, 13, 0xa89172, 0xc2bfb7); s.panels(g, 5.6, 12.4, 9., .75, tan, .12, 1., .1, fine=14.); s.band(g, 12.4, 13.8, .9, 0xd9d7d1); s.band(g, 4.8, 5.6, .8, 0xd9d7d1); s.cols(g, 0, 5, 9., .5, 0xc9c9c5, .3)
    face = [(a, b, m) for a, b, m in s.run(g, 400.) if -46 < ((a + b) / 2 - o) @ n < -18 and 0 < ((a + b) / 2 - o) @ t < 24 and m @ t < -.8]      # a plain white wall with signs where the bridge comes in
    for a, b, m in face:
        s.box(plan(shapely.Polygon([a, b, b + m * .5, a + m * .5])), 4.6, 14.2, WHITE); d = (b - a) / np.hypot(*(b - a)); q = (a + b) / 2 + m * .6
        for k, c in enumerate((0xdfe0dc, 0xd9a13a, 0xb5433a)): s.add(c, _quad(*[(*(q + d * u), s.z + 12.6 - k * 2.1 + h) for u, h in ((-2.6, -.7), (2.6, -.7), (2.6, .7), (-2.6, .7))]))
    overpass(s, R, at)
    way = [np.array(q) for q in ((30798.5, 30553.), (30816.6, 30587.4))]; u = (way[1] - way[0]) / np.hypot(*(way[1] - way[0])); v = np.array([-u[1], u[0]]); deck = 4.35      # the covered way on to Millenia Walk, over the raised deck
    strip = lambda w: plan(shapely.Polygon([way[0] - v * w, way[1] - v * w, way[1] + v * w, way[0] + v * w])); s.slab(strip(2.3), deck + 3.5, WHITE, .35)
    for k in np.arange(1.5, np.hypot(*(way[1] - way[0])), 5.): [s.add(WHITE, _beam((*(way[0] + u * k + v * w), s.z + deck), (*(way[0] + u * k + v * w), s.z + deck + 3.3), .22)) for w in (-1.9, 1.9)]
    e = max(_edges(g), key=lambda q: np.hypot(*(q[1] - q[0])) * (np.hypot(*((q[0] + q[1]) / 2 - (30655, 30320))) < 40)); a, b = e; t = (b - a) / np.hypot(*(b - a)); n = np.array([t[1], -t[0]]); m = (a + b) / 2; sq = lambda W, D, o=0: shapely.geometry.polygon.orient(shapely.Polygon([m + t * u * W + n * v for u, v in ((-1, -6), (1, -6), (1, D), (-1, D))]))
    s.tilt(sq(15, 9), 5.6, 20, .93, 1.08, 0x3f5358, 0xb9bcba); s.slab(sq(14.4, 8.6), 5.6, 0xa8683f, .9); [s.add(0xc9ccca, _beam((*(m + t * u + n * v), s.z), (*(m + t * u + n * v), s.z + 5), 1.1)) for u in (-9, 9) for v in (2, 6)]
    for i in range(-5, 6): s.add(0x2f5f9e, _beam((*(m + t * i * 2. + n * 10.1), s.z + 16.4), (*(m + t * i * 2. + n * 10.2), s.z + 18.4), .8))


def millenia_walk(s, p):
    """A row of silver pyramids with flat tops along a red-brown granite arcade, with one great pyramid in the middle over a hall with small arched windows, and open square gateways at the ends."""
    gran, dark, silver = 0x8c6556, 0x75524a, 0xb9c4c9; hall = p['w747519712']; area = lambda q: clean(q, .2); g = clean(s.geom, .3); small = [k for k, q in p.items() if 100 < q.area < 330 and k != 'r10346754' and k != 'w742192183']
    s.lit(grow(g, -1.), 0, 5.4, 0x54483f, 4, 0xa58f84); s.box(g, 5., 17, gran, 0xa99a91); s.panels(g, 5.2, 16.8, 3., 1.9, (gran, 0x926a5b, 0x866052), .08, 1., .05, fine=14.); s.band(g, 16.4, 17.4, .3, dark); s.slab(grow(g, 1.8), 5.2, 0xd9d6d0, .5); s.cols(g, 0, 5, 7., .5, 0xd6d1c8, -.6)
    def pyramid(q, h0, h1, k):
        c = np.array(q.centroid.coords[0]); v = shapely.get_coordinates(shapely.geometry.polygon.orient(shapely.minimum_rotated_rectangle(q)))[:4]; u = c + (v - c) * k; n = 7
        for i in range(4):
            a, b, d, e = v[i], v[(i + 1) % 4], u[(i + 1) % 4], u[i]
            for j in range(n): f = lambda x, y, w: (*(x + (y - x) * w), s.z + h0 + (h1 - h0) * w); w0, w1 = j / n, (j + 1) / n; s.add(int(s.rng.choice((silver, 0xc6d0d4, 0xadb9bf))), _quad(f(a, e, w0), f(b, d, w0), f(b, d, w1), f(a, e, w1)))
        s.add(0xdbe1e3, _cap(shapely.Polygon(u), s.z + h1))
    ys = [p[k].centroid.y for k in small]
    for k in small:
        q = area(p[k]); end = p[k].centroid.y in (min(ys), max(ys))
        if end:                                                                          # an open gateway on four piers
            v = shapely.get_coordinates(q)[:-1]; c = np.array(q.centroid.coords[0]); [s.add(gran, _beam((*(c + (x - c) * .88), s.z), (*(c + (x - c) * .88), s.z + 18), 1.8)) for x in shapely.get_coordinates(shapely.minimum_rotated_rectangle(q))[:4]]; s.box(q, 15.5, 18, gran)
        else: s.box(q, 16, 18, gran)
        pyramid(grow(q, -.3), 18, 31, .3)
    h = area(hall); s.box(h, 0, 25, gran, 0xa99a91); s.panels(h, 5.2, 24.8, 3., 1.9, (gran, 0x926a5b, 0x866052), .08, 1., .05, fine=14.); s.band(h, 24.4, 25.4, .3, dark); pyramid(grow(h, -1), 25.4, 47, .22)
    for y in (8, 13.4, 18.8): s.windows(grow(h, .1), y, y + 3., 1.4, 3.4, 0x2e3438, 'arch', trim=dark)
    if 'w748352170' in p: s.lit(area(p['w748352170']), 0, 32, gran, 6, 0xa99a91)


def westgate(s, p):
    """Shops round a tall open court under a dome of glass and steel, in projecting boxes of patterned silver and dark frames with strips of planting, and a blue glass office tower at the back."""
    g = clean(s.geom, .3); tw = clean(p['w679781363'], .3); full = clean(shapely.union(tw, p['w679781364']), .3); court = shapely.geometry.polygon.orient(grow(shapely.intersection(shapely.box(17893, 35128, 17976, 35182), grow(g, -20)), -.5)); ring = shapely.difference(g, court); ring = max(shapely.get_parts(ring), key=shapely.area); wall = 0x8b8179
    s.lit(grow(g, -.8), 0, 7, 0x6f8087, 6, 0xb7b4ad); e = [(*a, *b) for a, b in _edges(g)]; s.walls.append((wall, np.array(e), np.full(len(e), s.z + 6.), np.full(len(e), s.z + 30.), 6)); s.add(0xb7b4ad, _cap(ring, s.z + 29.8)); s.band(g, 29.4, 31., .4, 0x9d948b)
    s.add(0x9aa3a3, _wall(shapely.geometry.polygon.orient(court), s.z + 7, s.z + 30)); s.add(0x7f9468, _cap(court, s.z + 7.1))
    for i, (a, b, n) in enumerate(q for q in s.run(g, 15.) if np.hypot(*(q[1] - q[0])) > 9):
        t = (b - a); lo, hi, o = ((9, 21, 3.2), (15, 30.5, 2.2), (8, 28, 1.6), (17, 27, 3.6))[i % 4]; x, y = a + t * .06, b - t * .06; bx = shapely.geometry.polygon.orient(shapely.Polygon([x, y, y + n * o, x + n * o]))
        if i % 4 == 2: s.box(bx, lo, hi, 0x5b8145); continue                                # a wall of plants
        s.box(bx, lo, hi, 0xc4c9cc if i % 4 != 1 else 0x3e4144); s.panels(bx, lo + .4, hi - .4, 2.2, 2.2, (0xcfd4d6, 0xbcc2c5, 0xdadddf) if i % 4 != 1 else (0x6f8792, 0x7d95a0), .1, .92, .16, tri=i % 4 != 1)
    c = np.array(court.centroid.coords[0]); q = shapely.get_coordinates(shapely.segmentize(grow(court, 2), 5.))[:-1]; N = len(q); R = [(1., 0.), (.86, 5.), (.62, 9.2), (.32, 11.6), (0., 12.4)]; at = lambda i, k: (*(c + (q[i % N] - c) * R[k][0]), s.z + 30 + R[k][1])        # the dome
    for k in range(4):
        for i in range(N):
            f = _quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)) if k < 3 else [(at(i, 3), at(i + 1, 3), at(0, 4))]; s.add(0x6f929f if (i + k) % 3 else 0x83a5b0, f); s.add(0xd3d8d9, _beam(at(i, k), at(i + 1, k), .3) + _beam(at(i, k), at(i + (k < 3), k + 1), .28), 9.)
    s.lit(tw, 28, 98, 0x5f7f9f, 17, 0xb4b8ba); s.lit(full, 28, 94, 0x5f7f9f, 16, 0xb4b8ba); s.panels(full, 31, 94, 3., 4., (0x6889aa, 0x5a7a9a, 0x7797b5), .08, .6, .14); s.band(tw, 97.6, 99.2, .2, 0xc3cace)


def jem(s, p):
    """A brown box in thin stone courses with a rounded corner and a red sign, white framed terraces full of plants, and an office block with white balconies hung with green."""
    g = clean(s.geom, .2); brown = (0x8d8071, 0x9a8c7c, 0x7f7365, 0xa39686); white, leaf = 0xe4e4e0, 0x5f8a45; inner = lambda m: m[0] < 17962 or m[1] < 34995; s.lit(grow(g, -.8), 0, 8, 0x5b6468, 7, 0x86a05f); s.box(grow(g, -.1), 7, 28, 0x857868, 0x86a05f)
    s.panels(g, 7, 28.6, 4.5, .9, brown, .1, 1., .06, lambda m, n: not inner(m), fine=12.); s.band(g, 28., 29.4, .2, 0x8d8071)
    for i, (a, b, n) in enumerate(q for q in s.run(g, 13., lambda m, n: inner(m)) if np.hypot(*(q[1] - q[0])) > 8):       # terraces and glazed boxes on the plaza side
        t = b - a; x, y = a + t * .04, b - t * .04; o, h = ((4., 14), (2.6, 21), (5., 11), (2., 26))[i % 4]; bx = shapely.geometry.polygon.orient(shapely.Polygon([x, y, y + n * o, x + n * o])); s.lit(bx, 0 if i % 2 else 6, h, 0x7c9298, 6, leaf); s.band(bx, h - 1.2, h, .4, white); s.band(bx, 6, 7, .4, white)
        for _ in range(5): c = x + (y - x) * s.rng.uniform(.1, .9) + n * s.rng.uniform(.5, o - .4); s.add(leaf, bush(*c, s.z + h, s.rng.uniform(.8, 1.5), 1.8, 6), 10.)
    e = grow(g, -5); x0, y0, x1, y1 = e.bounds; shapely.prepare(e); A, B = np.array([17979., 34984.]), np.array([18026., 35082.]); d = (B - A) / np.hypot(*(B - A)); n = np.array([d[1], -d[0]]); L = np.hypot(*(B - A)); blk = lambda i, w, o=0.: shapely.geometry.polygon.orient(shapely.Polygon([A + d * i + n * (o - w), B - d * i + n * (o - w), B - d * i + n * (o + w), A + d * i + n * (o + w)])); body = blk(4, 11, -4)
    for _ in range(90):                                                                  # the roof garden
        q = (s.rng.uniform(x0, x1), s.rng.uniform(y0, y1))
        if shapely.contains_xy(e, *q) and not body.buffer(4).contains(shapely.Point(q)): s.add(leaf if s.rng.random() < .7 else 0x74994f, bush(*q, s.z + 28, s.rng.uniform(1.1, 2.4), s.rng.uniform(1.6, 3.4), 6), 14.)
    s.lit(body, 27, 74, 0x4d5a62, 11, 0x86a05f)
    for h in np.arange(32, 75, 4.3):                                                    # balconies and hanging plants on the long side that looks over the roofs
        s.slab(blk(3, 12.6, -5.2), h, white, .7)
        for u in np.arange(8, L - 8, 9.): c = A + d * (u + (h * 1.7) % 6) - n * 17.2; s.add(leaf, _solid(shapely.geometry.polygon.orient(shapely.Polygon([c - d * 1.3 - n * .3, c + d * 1.3 - n * .3, c + d * 1.3 + n * .5, c - d * 1.3 + n * .5])), s.z + h, s.z + h + 3.4), 18.)
    s.box(blk(-1, 4.5, 8.5), 27, 78, 0x54585c); s.slab(blk(2, 12.6, -5), 77, white, .8)
    v = min(shapely.get_coordinates(shapely.segmentize(g.exterior, 1.)), key=lambda q: np.hypot(q[0] - 18060, q[1] - 35092)); o = (v - s.c) / np.hypot(*(v - s.c)); t = np.array([o[1], -o[0]]); f = lambda u, h: (*(v + o * 1.3 + t * u), s.z + h); red = 0xd2322d
    s.add(red, _beam(f(4.4, 26), f(4.4, 21), .9) + _beam(f(4.4, 21), f(5.8, 20.4), .8) + _beam(f(.8, 23.4), f(2.6, 23.4), .7) + _beam(f(2.6, 24.6), f(2.6, 21.6), .7) + _beam(f(2.6, 24.6), f(.8, 24.6), .7) + _beam(f(2.6, 21.6), f(.6, 21.6), .7) + [x for u in (-1, -2.8, -4.6) for x in _beam(f(u, 21.4), f(u, 24.6), .7)] + _beam(f(-1, 24.6), f(-4.6, 24.6), .7))


def imm(s, p):
    """White car park with rounded corners and grey mesh bands, a blue rooftop sign, and low shops in front under boxes of pink, red and maroon glass with a garden on top."""
    g = clean(s.geom, .3); white, mesh = 0xe6e6e2, 0x9a9c9c; red = (0xa3264a, 0xd3493f, 0xe39bc6, 0x8a1f3f, 0xe8b3d6, 0xc23a45); low = cut(g, 18200, 35150, 18322, 35281); car = cut(g, 18200, 35281, 18345, 35400); rest = clean(shapely.difference(g, shapely.union(low, car).buffer(.05)), .3)
    s.lit(grow(rest, -.3), 0, 26, 0xd4d5d1, 6, 0xc6c7c4); s.panels(rest, 6, 25.6, 6., 3.2, (0xe2e3df, 0xd9dad6, 0xeaeae7), .1, 1., .08, fine=14.); s.band(rest, 25.4, 27., .3, white)
    s.lit(grow(car, -2.6), 0, 6, 0x4a4d4f, 6, 0xc6c7c4); s.box(grow(car, -.8), 5, 32, mesh, 0xc6c7c4); s.cols(car, 0, 5.4, 9., .7, white, 1.)
    for h0, h1 in ((5, 9.4), (11.6, 15), (17.2, 20.6), (22.8, 26.2), (28.4, 33.6)): s.band(car, h0, h1, .1, white, 26.); s.add(white, _wall(car, s.z + h0, s.z + h1))
    v = min(shapely.get_coordinates(car), key=lambda q: np.hypot(q[0] - 18268, q[1] - 35292)); o = np.array([-.85, -.52]); t = np.array([o[1], -o[0]]); f = lambda u, h: (*(v - o * 3 + t * u), s.z + h); blue = 0x2c8fae
    s.add(0x4a4350, _beam(f(9, 34), f(9, 40), 1.2)); [s.add(blue, _beam(f(k, 34), f(k, 40), 1.1) + _beam(f(k, 40), f(k - 2.8, 36), 1.) + _beam(f(k - 2.8, 36), f(k - 5.6, 40), 1.) + _beam(f(k - 5.6, 40), f(k - 5.6, 34), 1.1)) for k in (6.4, -1.)]
    s.lit(grow(low, -.6), 0, 10, 0x3b4246, 5, 0x86a05f); s.slab(low, 10.6, 0x55595a, .8, 0x86a05f); w = min(shapely.get_coordinates(low), key=lambda q: q[0])
    for c, r in ((w + (12, 0), 13.), (np.array([18285., 35205.]), 8.), (np.array([18285., 35268.]), 7.)):         # the coloured boxes
        q = shapely.intersection(shapely.Point(c).buffer(r * 1.45, quad_segs=1), grow(low, .8)); q = clean(q, .2); s.box(q, 3.6, 14.6, 0x7a2740, 0x86a05f); s.panels(q, 3.8, 14.4, 2.6, 1.7, red, .12, 1., .16); s.band(q, 14.2, 15., .15, 0x3f3b3e)
    e = grow(low, -4); x0, y0, x1, y1 = e.bounds
    for _ in range(70):
        q = (s.rng.uniform(x0, x1), s.rng.uniform(y0, y1))
        if e.contains(shapely.Point(q)): s.add(0x5f8a45, bush(*q, s.z + 10.6, s.rng.uniform(1.4, 3.), s.rng.uniform(2, 5), 6), 16.)


STROKES = {'a': '1,2.3 0,2.3 0,0 2,0 2,3 0,3', 'c': '2,3 0,3 0,0 2,0', 'd': '2,5 2,0 0,0 0,3 2,3', 'e': '0,1.5 2,1.5 2,3 0,3 0,0 2,0', 'g': '2,3 0,3 0,0 2,0|2,3 2,-1.4 0,-1.4', 'h': '0,0 0,5|0,3 2,3 2,0', 'i': '1,0 1,3', 'k': '0,0 0,5|2,3 0,1.4 2,0', 'l': '1,0 1,5',
           'n': '0,0 0,3 2,3 2,0', 'o': '0,0 0,3 2,3 2,0 0,0', 'p': '0,-1.4 0,3 2,3 2,0 0,0', 'r': '0,0 0,3 2,3', 's': '2,3 0,3 0,1.5 2,1.5 2,0 0,0', 't': '1,4.4 1,0 2,0|0,3 2,3', 'u': '0,3 0,0 2,0 2,3', 'w': '0,3 .5,0 1,2 1.5,0 2,3', 'x': '0,0 2,3|0,3 2,0', 'y': '0,3 0,0 2,0|2,3 2,-1.4 0,-1.4'}
CAPS = {'A': '0,0 1,5 2,0|.4,2 1.6,2', 'C': '2,5 0,5 0,0 2,0', 'D': '0,0 0,5 1.4,5 2,4 2,1 1.4,0 0,0', 'E': '2,5 0,5 0,0 2,0|0,2.5 1.6,2.5', 'G': '2,5 0,5 0,0 2,0 2,2.4 1.1,2.4', 'I': '1,0 1,5', 'J': '2,5 2,0 0,0 0,1.4', 'K': '0,0 0,5|2,5 0,2.2 2,0', 'L': '0,5 0,0 2,0', 'M': '0,0 0,5 1,2.5 2,5 2,0', 'N': '0,0 0,5 2,0 2,5', 'O': '0,0 0,5 2,5 2,0 0,0',
        'P': '0,0 0,5 2,5 2,2.4 0,2.4', 'Q': '0,0 0,5 2,5 2,0 0,0|1.2,1.2 2.3,-.4', 'R': '0,0 0,5 2,5 2,2.5 0,2.5 2,0', 'S': '2,5 0,5 0,2.5 2,2.5 2,0 0,0', 'T': '1,0 1,5|0,5 2,5', 'U': '0,5 0,0 2,0 2,5', 'W': '0,5 .5,0 1,3.4 1.5,0 2,5', 'Y': '0,5 1,2.5 2,5|1,2.5 1,0'}


def word(s, text, p, n, h, size, rgb, out=.7):
    """A sign in plain strokes. p is the middle of the sign on the wall, n the way the wall faces, size the height of a capital."""
    n = np.array(n, float) / np.hypot(*n); t = np.array([-n[1], n[0]]); k = size / 5; p = np.array(p, float) + n * out - t * (len(text) * 3 - 1) * k / 2; rgb = [rgb] * len(text) if isinstance(rgb, int) else rgb
    for i, ch in enumerate(text):
        for line in ({**STROKES, **CAPS}.get(ch) or '').split('|'):
            q = [tuple(map(float, v.split(','))) for v in line.split()]
            for a, b in zip(q[:-1], q[1:]): s.add(rgb[i], _beam((*(p + t * (i * 3 + a[0]) * k), s.z + h + a[1] * k), (*(p + t * (i * 3 + b[0]) * k), s.z + h + b[1] * k), .62 * k), 14.)


def garden(s, poly, h, n, inset=3., big=2.6, keep=None):
    """Bushes on a roof."""
    e = grow(poly, -inset); x0, y0, x1, y1 = e.bounds; shapely.prepare(e)
    for _ in range(n):
        q = (s.rng.uniform(x0, x1), s.rng.uniform(y0, y1))
        if shapely.contains_xy(e, *q) and (keep is None or not shapely.contains_xy(keep, *q)): s.add(0x5f8a45 if s.rng.random() < .7 else 0x74994f, bush(*q, s.z + h, s.rng.uniform(big * .5, big), s.rng.uniform(big * .6, big * 1.4), 6), 16.)


def hanging(s, poly, h, step=2.2, drop=(1., 2.6), keep=lambda m, n: True, out=.5):
    """Plants that spill over an edge."""
    for a, b, n in s.run(poly, step, keep):
        d = s.rng.uniform(*drop); c = [a + n * out, b + n * out]; s.add(int(s.rng.choice((0x5f8a45, 0x6f9a4c, 0x547d3f))), _quad((*c[0], s.z + h - d), (*c[1], s.z + h - d * s.rng.uniform(.6, 1.2)), (*c[1], s.z + h + .5), (*c[0], s.z + h + .5)) + _quad((*a, s.z + h + .5), (*c[0], s.z + h + .5), (*c[1], s.z + h + .5), (*b, s.z + h + .5)), 16.)


def oriented(*q): return shapely.geometry.polygon.orient(shapely.Polygon([tuple(v) for v in q]))


def nex(s, p):
    """Grey panels in three shades over teal glass: a box with a sloping shoulder at the south end, ending in a frame hung with creepers, terraces in the middle, a box raised on columns over lime green walls, and a car park at the back."""
    g = clean(s.geom, .3); grey = (0x8d9193, 0x9da1a2, 0x7f8486, 0xb2b5b5); teal, pale = 0x4f8186, 0xb9bcbc; d = np.array([.617, -.787]); n = np.array([.787, .617]); N = np.array([32359., 37043.])
    strip = lambda u0, u1, v0, v1: clean(shapely.intersection(g, oriented(N + d * u0 - n * v0, N + d * u1 - n * v0, N + d * u1 - n * v1, N + d * u0 - n * v1)), .2)
    south, raised = strip(90, 200, -4, 60), strip(-6, 42, -2, 34); west = cut(g, 32200, 36890, 32300, 37030); rest = clean(shapely.difference(g, shapely.union_all([south, west]).buffer(.05)), .3)
    s.lit(grow(rest, -.6), 0, 21, teal, 5, 0xb9bbb6); s.panels(rest, 5.4, 9.6, 3., 2.1, grey, .3, 1., .06, fine=14.); s.band(rest, 14.6, 15.4, .8, pale); s.band(rest, 20.4, 21.6, .8, pale); s.rail(rest, 21.6); garden(s, rest, 21, 40, 5., 2., raised)
    s.lit(grow(west, -.4), 0, 36, 0x8f9496 | MASONRY, 6, 0xb0b3b2); s.box(cut(west, 32232, 36925, 32282, 36995), 35, 41, 0xa3a7a8, 0xb5b8b7)
    for h in np.arange(6, 34, 4.4): s.band(west, h, h + 1.5, .5, 0xc3c6c5, 26.)
    s.panels(west, 5, 36.4, 5., 4.4, grey, .7, 1., .06, lambda m, o: o[1] > .3 or m[0] < 32234, fine=16.)
    s.lit(grow(south, -.5), 0, 32, teal, 5, 0xb0b3b2)                                                     # the south box; the panels climb towards the end
    for a, b, o in s.run(south, 2.4):
        u = ((a + b) / 2 - N) @ d; hi = 33. if u > 112 or o @ n < .5 else 13 + (u - 92)
        for h in np.arange(5, hi, 4.): s.add(int(s.rng.choice(grey)), _quad((*(a + o * .3), s.z + h), (*(b + o * .3), s.z + h), (*(b + o * .3), s.z + min(h + 3.95, hi)), (*(a + o * .3), s.z + min(h + 3.95, hi))), 14.)
    s.band(south, 32.4, 33.6, .5, pale); s.box(grow(south, -9), 32, 38, 0x9da1a2, 0xb5b8b7)
    s.lit(grow(raised, -.6), 22, 34, teal, 5, 0xb0b3b2); s.slab(grow(raised, 1.6), 22.4, 0x74797b, 1.4); s.panels(grow(raised, 1.2), 22, 30, 3., 2.7, grey, .3, 1., .06, fine=14.); s.band(raised, 33.6, 35, 1.4, pale); s.panels(grow(raised, -3), 9.6, 21.4, 2.6, 11.8, (0x9dba2f, 0xb7c94a, 0x7fa32a, 0xc9d46a), 3.4, 1., .05, lambda m, o: o @ n > .6)
    s.cols(raised, 0, 22, 11., .7, 0xa9adae, -.9, lambda m, o: o @ n > .6)
    e = np.array([32455., 36884.]); q = clean(shapely.intersection(g, shapely.Point(e).buffer(19)), .4); f = grow(q, 1.4)                       # the creepers
    for a, b, o in s.run(f, 3., lambda m, o: shapely.distance(shapely.Point(m), g.exterior) < 2.2 and not g.contains(shapely.Point(m))): s.add(0x8c9091, _beam((*a, s.z + 5), (*a, s.z + 35), .35), 12.)
    for h in (35, 27, 19, 11): hanging(s, f, h, 1.6, (5., 9.), lambda m, o: not g.contains(shapely.Point(m)), .3)
    face = max(((a, b, o) for a, b, o in s.run(south, 60., lambda m, o: o @ n < -.6)), key=lambda r: np.hypot(*(r[1] - r[0]))); m = face[1] - (face[1] - face[0]) * .3
    for c, o in ((m, face[2]), (N + d * 21, n)): word(s, 'nex', c, o, 26, 6.5, (0x3b6fb0, 0x57b04a, 0xd6403f), 2.2)


def waterway_point(s, p):
    """Long decks with planted edges that step round the bay, shops behind glass, and a skin of small blue, white and grey tiles towards the railway."""
    g = clean(s.geom, .3); up = 0xe4e2dc; bay = lambda m, n: n[1] > .1 and m[1] > 43170; s.lit(grow(g, -2.2), 0, 15, 0x5e7480, 5, 0xc3c4bc)
    for h, o in ((5.4, .6), (10.2, .1), (15, -.5)): s.band(g, h - 1.2, h, o, up, 26.); hanging(s, grow(g, o), h, 2.6, (.3, 1.), bay)
    s.panels(g, 5.6, 14, 2.2, 1.7, (0x2f6f9a, 0x5b95b5, 0xd9dcdc, 0xb4babd, 0x8fa3ae, 0xe6e6e2, 0x1f4f78), .1, 1., .05, lambda m, n: not bay(m, n), fine=12.)
    s.cols(g, 0, 4.4, 9., .45, up, 1.2); s.rail(g, 15)
    for a, b, n in s.run(grow(g, -3.4), 5.): q = a + (b - a) * s.rng.uniform(.2, .8); s.add(0x5f8a45, bush(*q, s.z + 15, s.rng.uniform(1.1, 2.1), s.rng.uniform(1.4, 3.2), 6), 16.)
    a, b, n = max((r for r in s.run(g, 200., lambda m, n: m[0] > 35720 and m[1] > 43190 and n[0] < -.5)), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'WATERWAY POINT', (a + b) / 2, n, 10.8, 3.4, 0x3f78e0, 1.4)


def jurong_point(s, p):
    """Long white walls in rough stone courses beside the station, a tall glass porch on branching columns, and the swooping red J."""
    g = clean(s.geom, .3); white = (0xeeeeea, 0xe4e4e0, 0xf3f3f0, 0xdcdcd8); east, west = clean(p['w1567244395'], .3), clean(p['w1567244387'], .3); old = cut(east, 13862, 35640, 13980, 35880)
    for q, h in ((west, 12.), (old, 21.)):
        s.lit(grow(q, -1.2), 0, 5, 0x5c6a70, 5, 0xc4c5c0); s.box(grow(q, -.2), 4.6, h, 0xdededa, 0xc4c5c0); s.panels(q, 4.6, h, 7., .85, white, .06, 1., .05, fine=14.); s.band(q, h - .2, h + 1., .3, 0xe9e9e5); s.slab(grow(q, 2.4), 4.6, 0xcfd6d8, .3)
    s.lit(p['w463191769'], 20, 26, 0xd3d4d0 | MASONRY, 5, 0xc4c5c0); s.lit(grow(old, -14), 20.5, 24, 0x9db3b8, 4, 0xaec3c8)
    a, b, n = max((r for r in s.run(west, 200., lambda m, n: n[1] < -.8 and 13795 < m[0] < 13850)), key=lambda r: np.hypot(*(r[1] - r[0]))); t = np.array([-n[1], n[0]]); m = min((a, b), key=lambda q: q @ t) + t * 6; f = lambda u, h: (*(m + n * .9 + t * u), s.z + h); red = 0xd9412f
    pts = [(-3.4, 11.8), (-.6, 14.2), (.2, 13.2), (-1.6, 8.8), (-3.6, 5.6), (-5.2, 5.4), (-4.6, 7.4), (-1.8, 9.8), (1.8, 11.6)]; [s.add(red, _beam(f(*u), f(*v), .55), 16.) for u, v in zip(pts[:-1], pts[1:])]; s.add(0xb02a5c, _beam(f(2.4, 13), f(4, 15), .5) + _beam(f(2.4, 15), f(4, 13), .5) + _beam(f(3.2, 12.6), f(3.2, 15.4), .5))
    word(s, 'JURONG', m + t * 7, n, 9.4, 2.1, red, .7); word(s, 'POINT', m + t * 7, n, 6.4, 2.1, 0x6b7074, .7)
    c = m - t * 30 + n * 2; porch = oriented(c - t * 14 - n * 14, c + t * 14 - n * 14, c + t * 14 + n * 6, c - t * 14 + n * 6); s.lit(grow(porch, -2.5), 0, 14, 0x84a9ae, 5, 0xc9d3d3); s.slab(porch, 16.4, 0xe9ebea, 1., 0xc9d3d3)
    for u in (-10, -3.4, 3.4, 10):
        q = c + t * u + n * 4.4; s.add(0xe9ebea, _lathe(*q, [(.7, 0), (.6, 11)], s.z, 10), 14.); [s.add(0xe9ebea, _beam((*q, s.z + 10.6), (*(q + t * dx + n * dy), s.z + 15.6), .3), 9.) for dx, dy in ((-3, 1), (3, 1), (-3, -5), (3, -5))]


def tampines_mall(s, p):
    """A curved glass front in five bands between folded grey metal ledges, thin upright fins along the sides, and white boxes for the cinema and car park."""
    g = clean(s.geom, .3); metal = (0xa6abae, 0x8e9497, 0xbcc0c2, 0x767c80); front = lambda m, n: m[0] > 40418 and m[1] < 37215; s.lit(grow(g, -1.4), 0, 27, 0x3f8088, 5, 0xb9bcba); s.cols(g, 0, 5, 7., .6, 0x9ba0a2, .4, front)
    for h in (4.6, 9.8, 15, 20.2, 25.4):                                                  # each ledge is a row of folded plates
        H = 3.4 if h > 25 else 1.7; s.band(g, h, h + H, -.3, 0x9ba0a3, 26.)
        for a, b, n in s.run(g, 2.8, front): u, v = s.rng.uniform(.15, 1.1, 2); s.add(int(s.rng.choice(metal)), _quad((*(a + n * .2), s.z + h), (*(b + n * .2), s.z + h), (*(b + n * v), s.z + h + H), (*(a + n * u), s.z + h + H)), 18.)
    s.box(grow(g, -.9), 27, 28.8, 0x9ba0a3, 0xb9bcba); side = lambda m, n: not front(m, n)
    for a, b, n in s.run(g, 2.4, side): o = s.rng.uniform(.5, 1.3); c = (a + b) / 2 + n * o; s.add(int(s.rng.choice((0xb0b5b8, 0xa5aaad, 0xbdc2c4))), _quad((*a, s.z + 4.8), (*c, s.z + 4.8), (*c, s.z + 28.6), (*a, s.z + 28.6)) + _quad((*c, s.z + 4.8), (*b, s.z + 4.8), (*b, s.z + 28.6), (*c, s.z + 28.6)), 20.)
    for k, h in (('w320763916', 38), ('w320763917', 34)): q = clean(p[k], .2); s.box(q, 28, h, 0xe6e7e4, 0xc9cbc8); s.panels(q, 28.4, h - .4, 5., 2.6, (0xe6e7e4, 0xdcddda, 0xefefec), .08, 1., .1); s.band(q, h - .2, h + .7, .2, 0xd4d6d3)
    a, b, n = max((r for r in s.run(g, 200., lambda m, n: n[0] > .5 and m[1] > 37200)), key=lambda r: np.hypot(*(r[1] - r[0]))); t = (b - a) / np.hypot(*(b - a)); L = np.hypot(*(b - a)); f = lambda u, v, h: (*(a + t * u + n * v), s.z + h)
    s.add(0x9fc4c4, _quad(f(2, .5, 11), f(L - 2, .5, 11), f(L - 2, 8, 13), f(2, 8, 13)) + _quad(f(2, 8, 12.9), f(L - 2, 8, 12.9), f(L - 2, .5, 10.9), f(2, .5, 10.9)), 16.)               # the canopy and its lattice
    k = max(2, round(L / 7)); W = (L - 4) / k; [s.add(0x5b6063, _beam(f(2 + W * i, .5, 11.1), f(2 + W * (i + 1), 8, 13.1), .5) + _beam(f(2 + W * (i + 1), .5, 11.1), f(2 + W * i, 8, 13.1), .5), 12.) for i in range(k)]; [s.add(0x9ba0a2, _lathe(*f(2 + W * i, 7, 0)[:2], [(.5, 0), (.5, 12.8)], s.z, 8), 12.) for i in range(0, k + 1, 2)]


def northpoint_city(s, p):
    """White planted terraces with green fins curving under the flats, a plain white panelled block to the north, and a rust coloured canopy like a row of trees at the bus stop."""
    north, g = clean(p['w154142373'], .3), clean(p['w349390434'], .4); white = 0xeeeeea; green = (0x3f7d52, 0x2f6a46, 0x6da56f, 0x57935c); s.lit(grow(g, -2.4), 0, 8.4, 0x4c5659, 5, 0xb9bdb0); s.band(g, 4.4, 5.6, .5, 0x8b8e8b, 26.); hanging(s, grow(g, .5), 5.6, 3., (.8, 1.8))
    s.lit(grow(g, -1.4), 8, 12.6, 0x6f8a86, 5, 0x86a05f); s.band(g, 7.4, 9., .2, white, 26.); s.band(g, 11.8, 13.2, .7, white, 26.); s.cols(g, 0, 7.6, 11., .6, 0x6e7371, .8); hanging(s, grow(g, .7), 13.2, 3., (.6, 1.8)); s.rail(g, 13.2)
    for a, b, n in s.run(g, 1.5): s.add(int(s.rng.choice(green)), _quad((*a, s.z + 9), (*(a + n * .7), s.z + 9), (*(a + n * .7), s.z + 11.8), (*a, s.z + 11.8)), 9.)
    for a, b, n in s.run(grow(g, -3.4), 6.): q = a + (b - a) * s.rng.uniform(.2, .8); s.add(0x5f8a45, bush(*q, s.z + 12.6, s.rng.uniform(1.2, 2.4), s.rng.uniform(1.8, 4.), 6), 18.)
    s.lit(grow(north, -1.), 0, 7, 0x5a666c, 6, 0xc9cac6); s.box(grow(north, -.2), 6, 23, 0xe2e2de, 0xc9cac6); s.panels(north, 6, 23, 4., 2.8, (0xf0f0ec, 0xe8e8e4, 0xf5f5f2), .08, 1., .12, fine=16.); s.band(north, 22.6, 23.8, .2, 0xe2e2de); s.slab(grow(north, 2.2), 5.6, 0xd6d8d6, .5)
    x = min(v[0] for v in shapely.get_coordinates(north)); s.add(0x2c3034, _solid(shapely.box(x - .7, 45746, x - .1, 45760), s.z + 9, s.z + 20)); s.add(0xc9587e, _solid(shapely.box(x - .8, 45747, x - .7, 45759), s.z + 9.6, s.z + 19.4))
    rust = 0xb5674a; X = 28238.; top = lambda y: 9.2 + 2.6 * math.cos((y - 45645) / 26 * math.pi) ** 2                          # the canopy
    ys = np.linspace(45616, 45674, 21); [s.add(0x7d8a8c, _quad((X - 8, a, s.z + top(a)), (X + 5, a, s.z + top(a) + .8), (X + 5, b, s.z + top(b) + .8), (X - 8, b, s.z + top(b))) + _quad((X - 8, b, s.z + top(b) - .1), (X + 5, b, s.z + top(b) + .7), (X + 5, a, s.z + top(a) + .7), (X - 8, a, s.z + top(a) - .1)), 18.) for a, b in zip(ys[:-1], ys[1:])]
    for a, b in zip(ys[:-1], ys[1:]): s.add(rust, _beam((X - 8, a, s.z + top(a)), (X - 8, b, s.z + top(b)), .7) + _beam((X + 5, a, s.z + top(a) + .8), (X + 5, b, s.z + top(b) + .8), .5) + _beam((X - 8, a, s.z + top(a)), (X + 5, b, s.z + top(b) + .8), .35), 16.)
    for y in np.arange(45619, 45674, 13.): s.add(rust, _beam((X - 3, y, s.z), (X - 3, y, s.z + 5), 1.1) + [t for dx, dy in ((-4, -4), (-4, 4), (6, -4), (6, 4)) for t in _beam((X - 3, y, s.z + 4.6), (X - 3 + dx, y + dy, s.z + top(np.clip(y + dy, 45616, 45674)) - .2), .55)], 16.)
    word(s, 'Northpoint City', (X - 8, 45645), (-1, 0), 11.6, 3.6, (0x4b4a86,) * 11 + (0x5fa64a,) * 4, .2)


def causeway_point(s, p):
    """White stone walls with rounded corners and dark slots for the car park, a drum of blue glass under a steel ring at the road corner, and tall blue glass panels between dark louvres towards the station."""
    g = clean(s.geom, .3); white = (0xe9e9e5, 0xdfdfdb, 0xf1f1ee); s.lit(grow(g, -1.6), 0, 5.4, 0x545f64, 5, 0xc3c4c0); s.box(grow(g, -.2), 5, 30, 0xe1e1dd, 0xc3c4c0); s.panels(g, 5, 30, 5., 1.7, white, .06, 1., .06, fine=14.); s.slab(grow(g, 2.6), 5.2, 0xb9bfc1, .5); s.band(g, 29.6, 30.8, .2, 0xe9e9e5)
    corner = lambda m, n: shapely.distance(shapely.Point(m), shapely.Point(22676, 46368)) < 26; station = lambda m, n: n[1] > .75 and m[0] < 22740
    for h in (22.4, 26.4): s.panels(g, h, h + 1.5, 4.2, 1.5, (0x3a3f42,), .16, 1., .9, lambda m, n: not corner(m, n) and not station(m, n), fine=12.)
    for a, b, n in s.run(g, 2.4, corner): s.add(int(s.rng.choice((0x6da8ba, 0x7db6c6, 0x5f98ab))), _quad((*(a + n * .5), s.z + 5.4), (*(b + n * .5), s.z + 5.4), (*(b + n * .5), s.z + 27), (*(a + n * .5), s.z + 27)), 20.); s.add(0xdfe3e4, _beam((*(a + n * .7), s.z + 5.4), (*(a + n * .7), s.z + 31.6), .3), 14.); s.add(0xdfe3e4, _beam((*(a + n * .7), s.z + 31.6), (*(b + n * .7), s.z + 31.6), .45) + _beam((*(a + n * .7), s.z + 27.2), (*(b + n * .7), s.z + 31.6), .22), 14.)
    for a, b, n in s.run(g, 4.2, station):                                                 # the blue panels lean a little in their frames
        m = a + (b - a) * .58
        for i, h in enumerate((6, 11.4, 16.8, 22.2)):
            k = (b - a) * .1 * (-1) ** i; f = lambda q, y: (*(q + n * .5), s.z + y); s.add(0x74b2c6 if s.rng.random() < .7 else 0x8cc3d2, _quad(f(a + k, h), f(m + k, h), f(m - k, h + 5), f(a - k, h + 5)), 14.); s.add(0x343a40, _quad(f(m + k, h), f(b + k, h), f(b - k, h + 5), f(m - k, h + 5)), 14.)
    for h in (5.8, 11.2, 16.6, 22, 27.4):
        for a, b, n in s.run(g, 12., station): s.add(0x8f979b, _beam((*(a + n * .6), s.z + h), (*(b + n * .6), s.z + h), .45), 14.)
    s.box(oriented((22690, 46400), (22728, 46414), (22720, 46436), (22682, 46422)), 30, 36, 0xdfdfdb, 0xc3c4c0); shades = (0x57a04a,) * 8 + (0xe0a63c,) * 6
    for keep, h in ((station, 28.4), (lambda m, n: n[0] < -.85, 17.)):
        a, b, n = max(s.run(g, 200., keep), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'Causeway Point', (a + b) / 2, n, h, 3.4, shades, 1.)


def parkway_parade(s, p):
    """A pale stone office tower with cut corners and dark ribbon windows, a tall wall of green glass over the entrance, and a blind stone box beside it."""
    g = clean(p['w561552045'], .3); stone = (0xcfc8c0, 0xc6bfb7, 0xd8d2ca); s.lit(grow(g, -1.2), 0, 6, 0x5a6064, 6, 0xbdbab4); s.box(grow(g, -.2), 5.4, 26, 0xcac3bb, 0xbdbab4); s.panels(g, 5.4, 26, 4.4, 1.9, stone, .06, 1., .08, fine=14.); s.band(g, 25.6, 27, .3, 0xd8d2ca); s.slab(grow(g, 2.2), 5.4, 0xb4b1ac, .5)
    for h in (12, 17, 22): s.panels(g, h, h + 1.3, 5., 1.3, (0x4a4f52,), .14, 1., .8, lambda m, n: n @ s.f < .3, fine=12.)
    t = clean(p['w561552049'], 1.); s.lit(t, 0, 84, 0x43494d, 6, 0xbdbab4)
    for h in np.arange(5, 84, 4.): s.band(t, h, h + 1.9, .35, 0xd2cac2, 34.)
    s.band(t, 81, 86, .4, 0xd2cac2, 40.)
    for a, b in _edges(t):                                                                  # solid corners
        L = np.hypot(*(b - a)); d = (b - a) / L; n = np.array([d[1], -d[0]]); w = min(2.4, L / 4)
        for q, r in ((a, a + d * w), (b - d * w, b)): s.add(0xd2cac2, _quad((*(q + n * .4), s.z + 5), (*(r + n * .4), s.z + 5), (*(r + n * .4), s.z + 86), (*(q + n * .4), s.z + 86)), 40.)
    a, b = np.array([35969., 31611.]), np.array([35905., 31567.]); d = (b - a) / np.hypot(*(b - a)); n = np.array([d[1], -d[0]]); a, b = a + d * 1., a + d * 42; f = lambda q, v, h: (*(q + n * v), s.z + h); s.add(0x2f8a76, _quad(f(a, 1.2, 7), f(b, 1.2, 7), f(b, 1.2, 25.4), f(a, 1.2, 25.4)), 30.)
    for i in range(15): q = a + (b - a) * i / 14; s.add(0x8fbfb2, _beam(f(q, 1.3, 7), f(q, 1.3, 25.4), .22), 9.)
    for h in np.linspace(7, 25.4, 8): s.add(0x8fbfb2, _beam(f(a, 1.3, h), f(b, 1.3, h), .22), 9.)
    s.add(0x9da3a5, _solid(oriented(a + n * .2, b + n * .2, b + n * 7, a + n * 7), s.z + 5.6, s.z + 6.6) + _cap(oriented(a + n * .2, b + n * .2, b + n * 7, a + n * 7), s.z + 5.6), 20.); word(s, 'Parkway Parade', a + d * 57, n, 18, 1.9, 0x37618f, .6)
    a, b, n = max(s.run(t, 200., lambda m, n: n[1] > .5), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'PP', (a + b) / 2, n, 81.6, 3.8, (0x57a04a, 0x3b6fb0), .8)
    south = max(s.run(g, 200., lambda m, n: n[1] < -.8), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'PARKWAY PARADE', (south[0] + south[1]) / 2, south[2], 20, 3.4, 0x4468b4, .7)


def great_world(s, p):
    """Pale concrete panels between dark upright rods, and a deep funnel of timber round the glass entrance with the name in teal."""
    g = clean(s.geom, .4); pale = (0xd3d4d2, 0xc9cac8, 0xdcdddb); s.lit(grow(g, -1.), 0, 5.6, 0x4d565b, 5, 0xc3c4c0); s.box(grow(g, -.3), 5, 17, 0xbfc0be, 0xc3c4c0); s.panels(g, 5, 17, 5.2, 12, pale, .1, .72, .5, fine=16.); s.band(g, 16.6, 18, .25, 0x5b6063); s.slab(grow(g, 1.6), 5, 0x4a4f52, .4)
    for a, b, n in s.run(g, 1.3): s.add(0x4a4f52, _beam((*(a + n * .05), s.z + 5.4 + s.rng.uniform(0, 2.6)), (*(a + n * .05), s.z + 16.6), .28), 7.)
    a, b, n = min((r for r in s.run(g, 24., lambda m, n: n[0] > .7)), key=lambda r: np.hypot(*((r[0] + r[1]) / 2 - (27862, 30728)))); m = (a + b) / 2; t = np.array([-n[1], n[0]]); f = lambda u, v, h: (*(m + t * u + n * v), s.z + h); wood = 0x9a5a34
    out = [(-15, 6), (15, 6), (15, 18.4), (-15, 18.4)]; inn = [(-3, 6), (12, 6), (12, 12.6), (-3, 12.6)]; [s.add(wood if i != 2 else 0x86492a, _quad(f(*(out[i][0], 2.4, out[i][1])), f(out[(i + 1) % 4][0], 2.4, out[(i + 1) % 4][1]), f(inn[(i + 1) % 4][0], .5, inn[(i + 1) % 4][1]), f(inn[i][0], .5, inn[i][1])), 24.) for i in range(4)]
    s.add(0x5e7f86, _quad(f(-3, .5, 6), f(12, .5, 6), f(12, .5, 12.6), f(-3, .5, 12.6)), 20.); [s.add(0x3f4447, _beam(f(*u), f(*v), .7), 24.) for u, v in (((-15, 2.2, 5.6), (-15, 2.2, 18.8)), ((15, 2.2, 5.6), (15, 2.2, 18.8)), ((-15, 2.2, 18.6), (15, 2.2, 18.6)))]
    s.add(0x4a4f52, _solid(oriented(m - t * 21, m + t * 21, m + t * 21 + n * 7, m - t * 21 + n * 7), s.z + 4.8, s.z + 5.4) + _cap(oriented(m - t * 21, m + t * 21, m + t * 21 + n * 7, m - t * 21 + n * 7), s.z + 4.8), 20.); word(s, 'GREAT', m + t * 4.5, n, 9.6, 2.3, 0x35c1b5, .9); word(s, 'WORLD', m + t * 4.5, n, 6.8, 2.3, 0x35c1b5, .9)


def city_square_mall(s, p):
    """A wide curved glass front under two sweeping roofs, a glass box in a brown stone frame beside it, a pale mesh car park with the four coloured petals, and dark walls round an open corner at the back."""
    g = clean(s.geom, .3); n = np.array([-.76, .65]); t = np.array([-n[1], n[0]]); o = np.array([30550., 32665.]); at = lambda u, v: o + t * u + n * v; zone = lambda u0, u1, v0, v1: clean(shapely.intersection(g, oriented(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1))), .3)
    front = lambda m, k: k @ n > .5; s.lit(grow(g, -1.4), 0, 6, 0x5d5a57, 6, 0xb9b9b4); s.box(grow(g, -.3), 5.4, 30, 0x5b5f63, 0xb9b9b4); s.panels(g, 5.4, 30, 3.6, 2.4, (0x5b5f63, 0x666a6e, 0x52565a), .06, 1., .08, lambda m, k: not front(m, k), fine=14.); s.band(g, 29.6, 31, .3, 0x74787b)
    U = [at_ @ t - o @ t for at_ in shapely.get_coordinates(g) if (at_ - o) @ n > -12]; lo, hi = min(U), max(U); L = hi - lo; w = lambda x: lo + L * x
    glass = lambda poly, h0, h1, frame, rgb=0x5f8fae: (s.lit(poly, h0, h1, rgb, 5, 0xb9b9b4), [s.band(poly, h, h + .5, .15, frame, 20.) for h in np.arange(h0 + 4, h1, 4.6)])
    car = zone(w(-.2), w(.26), -60, 40); box = zone(w(.66), w(1.2), -34, 40); mid = zone(w(.22), w(.7), -40, 40)
    s.box(grow(car, .2), 6, 33, 0xc3c7c8, 0xb9b9b4); s.panels(grow(car, .2), 6, 33, 2.4, 1.5, (0xcfd3d4, 0xbcc1c2, 0xd9dcdc), .1, 1., .14, front)
    glass(grow(box, .3), 6, 27, 0x9a7462); s.band(box, 25.6, 28, .9, 0x9a7462, 26.); s.band(box, 5.6, 7.2, .9, 0x9a7462, 26.); s.cols(box, 0, 6, 9., .8, 0x9a7462, .4, front)
    c = np.linspace(-1, 1, 13); bow = lambda k, depth, v0: oriented(*[at(w(.46) + x * L * k, v0 + depth * (1 - x * x)) for x in c], at(w(.46) + L * k, -34), at(w(.46) - L * k, -34)); base = max((q - o) @ n for q in shapely.get_coordinates(mid)) - 5.
    a, b = bow(.25, 3., base + 3), bow(.24, 4., base - 4); glass(a, 6, 31, 0xa9b4b9); glass(b, 30, 38, 0xa9b4b9)
    for q, h, d in ((bow(.33, 6., base - 1), 40.4, 1.4), (bow(.27, 4., base + 4.4), 31.6, .8)): s.slab(q, h, 0xd7d9d5, d, 0xc6c8c3)
    k = at(w(.12), max((q - o) @ n for q in shapely.get_coordinates(car))); m = k; f = lambda u, v, h: (*(m + t * u + n * v), s.z + h)
    for u, h, rgb in ((-5.4, 25.6, 0xe0379a), (-2.8, 25.9, 0x3fae5a), (-5.1, 22.9, 0x35a7dd), (-2.4, 23.2, 0xf2b632)): s.add(rgb, _quad(f(u - 1.3, .8, h - 1.1), f(u + 1.1, .8, h - 1.4), f(u + 1.4, .8, h + 1.1), f(u - 1.1, .8, h + 1.4)), 16.)
    word(s, 'CITY', m + t * 3.2, n, 26, 1.7, 0x4a4d50, .8); word(s, 'SQUARE', m + t * 4.3, n, 23.8, 1.7, 0x4a4d50, .8); word(s, 'MALL', m + t * 3.2, n, 21.6, 1.7, 0x4a4d50, .8)
    v = np.array([30591., 32566.]); e = clean(shapely.intersection(g, shapely.Point(v).buffer(22, quad_segs=1)), .3)                       # the open corner
    for h in (12, 18, 24): s.band(e, h, h + 1., .8, 0xd8b98c, 20.)
    s.lit(grow(e, .5), 6.4, 28, 0xc7a878, 5, 0xb9b9b4); s.band(e, 28, 31.4, 1., 0x3f4347, 26.); s.box(cut(g, 30600, 32600, 30655, 32665), 30, 36, 0x74787b, 0xb9b9b4)


#: bearing the front faces, height, storeys (0 where not known), year opened, shape
MODELS = {'w46515799': (28., 88., 0, 1993, ngee_ann), 'w231917869': (28., 30., 0, 2009, ion), 'w46671408': (180., 28., 0, 2006, vivocity), 'w172518499': (242., 22.4, 5, 1982, tangs),
          'w160969934': (242., 89., 0, 1982, marriott), 'w48031573': (132., 38., 0, 2009, bugis_plus), 'w41889999': (15., 47.5, 0, 2009, orchard_central),
          'w104352121': (100., 49., 0, 2012, star_vista), 'w39487263': (210., 30., 0, 1986, raffles_city), 'w172518503': (28., 71., 0, 1986, wisma), 'w539767937': (200., 42.5, 0, 1974, plaza_singapura), 'w172518496': (208., 31., 0, 1998, paragon),
          'w52236347': (18., 48., 0, 2009, somerset_313), 'w182822197': (14., 91., 0, 2014, orchard_gateway), 'w1075237479': (45., 85.8, 25, 2007, clarke_central), 'r14347771': (322., 64., 16, 1973, golden_mile), 'w44414589': (222., 107., 31, 1973, peoples_park),
          'w432515092': (120., 42.9, 0, 2019, funan), 'w47198841': (225., 21.8, 0, 0, mustafa), 'w178437069': (225., 21.8, 0, 0, mustafa),
          'w46503590': (195., 58., 0, 2006, cathay), 'w172518492': (208., 96., 0, 0, lucky_plaza), 'r4131188': (295., 27., 0, 0, far_east_plaza), 'w728368561': (28., 110., 0, 2009, mandarin_gallery),
          'w172521292': (208., 85., 0, 0, heeren), 'w46503585': (198., 31., 0, 1983, centrepoint), 'w172364977': (318., 62., 0, 1995, bugis_junction), 'w30527021': (222., 30., 0, 0, sim_lim_square),
          'w303311927': (207., 20., 0, 1986, marina_square), 'w747734200': (270., 47., 0, 1995, millenia_walk), 'w158234014': (150., 98., 0, 2013, westgate), 'r13156866': (45., 77., 0, 2013, jem), 'w33543880': (240., 33., 0, 0, imm),
          'w174035941': (52., 41., 0, 2010, nex), 'w301736937': (20., 15., 0, 2016, waterway_point), 'r21400876': (160., 26., 0, 0, jurong_point), 'w166194030': (120., 38., 0, 1995, tampines_mall), 'w707600485': (270., 23., 0, 1992, northpoint_city),
          'w1395633020': (200., 36., 0, 0, causeway_point), 'w44121572': (325., 86., 0, 0, parkway_parade), 'w161136289': (60., 18., 0, 0, great_world), 'w102429452': (310., 40., 0, 2009, city_square_mall)}
#: buildings with a mapped height worth keeping, and pieces that stay as they are mapped
NAMES = {'w46671408': 'VivoCity', 'w160969934': 'Singapore Marriott Tang Plaza Hotel'}      # not named on the mapped building
MAPPED, LEAVE = {'w160969934', 'w39487263'}, {'w231917896', *(f'w{463191756 + i}' for i in range(12))}
WHOLE = {'w303311927', 'w161136289'}                                                    # all of their mapped pieces stay
LIFT = {'w393090492': 4.1}                                                                # the deck between Marina Square and Millenia Walk, mapped from the low ground: up to the level of the bridge, clear of Raffles Boulevard
SLOPING = {'w303311927'}                                                              # stands on ground of different heights: its walls reach down to the lowest
DROP = {'w361112097', 'w393090491', 'w823789587'}                                                       # mapped a second time inside City Square Mall; the plain block that stood for Marina Square's bridge; HarbourFront station, which is underground


def find(B, parent, keep, base, h, s):
    """Take over the mapped pieces, and write down their outlines for the baking step."""
    ids = B.osm.values; out = {}
    for osm, (_, high, *_) in MODELS.items():
        for i in np.nonzero(ids == osm)[0]:
            kids = [k for k in np.nonzero(parent == i)[0] if ids[k] not in LEAVE and osm not in WHOLE]; out[osm] = {ids[k]: shapely.to_wkt(B.geometry.values[k], rounding_precision=2) for k in kids}
            keep[kids] = False; keep[i] = True
            if osm not in MAPPED: base[i] = 0; h[i] = high; s[i] = 4
    for osm, up in LIFT.items(): base[ids == osm] += up; h[ids == osm] += up
    keep[np.isin(ids, list(DROP))] = False; json.dump(out, open(f'{WORK}/malls.json', 'w')); print('malls', len(out), 'not found:', [o for o in MODELS if o not in out])


def load():
    if not SITES: SITES.update({o: {k: shapely.from_wkt(w) for k, w in v.items()} for o, v in json.load(open(f'{WORK}/malls.json')).items()})


def build(osm, geom, z): f, _, _, _, fn = MODELS[osm]; s = Mall(geom, z, f, 5, True); fn(s, SITES[osm]); tone(s); s.walls = [(muted(w[0] & 0xffffff) | w[0] & ~0xffffff, *w[1:]) for w in s.walls]; return s
def core(osm, geom): s = build(osm, geom, 0.); return shapely.buffer(shapely.union_all(s.solid), -.3, join_style='mitre') if s.solid else None
