"""SkyVille @ Dawson, blocks 86 to 88 Dawson Road with the car park beside them, 147.8 m, WOHA, 2015: three linked towers of flats, each of four wings round open courtyards. Every eleven
storeys a brown walkway folds round a pair of wings and carries a garden across the gap between them; on top are pergolas roofed with solar panels.

HDB's outline is the whole tower. OpenStreetMap only has its roof, as a slab from the 47th floor up."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.mall import BLANK, bush, clean, oriented
from ..kit.shapes import Walls, _beam, _cap, _edges, _wall
from ..kit.site import tone
from ..kit.tower import BALCONY, BANDS, DARK, GREY, GRID, PIERS, TEAL, Tower

HIGH, FLOORS = 147.8, 47
F = HIGH / FLOORS                                                    # the renderer spaces the rows of windows by this
DECKS = [2.5 * F, 13 * F, 23.5 * F, 34 * F, 44.5 * F]                # 3rd, 14th, 25th, 36th and 47th floor
WHITE, FRAME, BROWN, STONE, SHADE = 0xeceae4, 0xe6e2d8, 0x8d7b6e, 0xb3aaa0, 0x9a9894
SALMON, OCHRE, OLIVE, ORANGE = 0xd9956f, 0xcfac68, 0xaaa069, 0xc9713f
LINK = 23.                                                           # from the end of one tower's core to the next


def tower(geom, z, south, north, paint, link):
    """south, north: the decks (1 to 3) that cross the gap on that side. paint: colour of the panels in each of the four stacks of flats."""
    s = Tower(geom, z, 172); g = s.geom; mitre = dict(join_style='mitre')
    parts = shapely.get_parts(shapely.buffer(shapely.buffer(g, -1.6, **mitre), 1.6, **mitre))
    wings = [clean(p, .5) for p in sorted(parts, key=lambda p: -p.area)[:4]]; flats = shapely.union_all(wings)
    hub = np.mean([w.centroid.coords[0] for w in wings], 0)
    core = [clean(p, .25) for p in shapely.get_parts(shapely.buffer(shapely.difference(g, shapely.buffer(flats, .05)), 0)) if p.area > 6]
    s.solid += [*wings, *core]

    def walls(edges, h0, h1, rgb, facade=0, glass=0):
        if edges: s.walls.append((rgb, np.array([(*a, *b) for a, b in edges]), np.full(len(edges), z + h0), np.full(len(edges), z + h1), FLOORS, facade, glass))
    def lid(p, h, rgb, fine=30.): s.add(rgb, _cap(p, z + h), fine)
    def plate(p, h, thick, rgb, top=None, fine=20.): lid(p, h, top or rgb, fine); s.add(rgb, [t[::-1] for t in _cap(p, z + h - thick)] + _wall(p, z + h - thick, z + h), fine)

    W = []                                                           # each wing: outline, direction out, along its long face from the core outwards, the two ends of that face
    for w in wings:
        a, b = max(((a, b) for a, b in _edges(w) if np.dot([(b - a)[1], -(b - a)[0]], (a + b) / 2 - hub) > 0), key=lambda e: np.hypot(*(e[1] - e[0])))
        t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]]); q = shapely.get_coordinates(w); m = hub @ s.r
        lo, hi, top = (q @ t).min(), (q @ t).max(), (q @ o).max(); ends = sorted((t * v + o * top for v in (lo, hi)), key=lambda p: abs(p @ s.r - m)); W.append((w, o, ends[0], ends[1]))
    pairs = {k: sorted((w for w in W if (w[1] @ s.f > 0) == (k == 'south')), key=lambda w: w[3] @ s.r) for k in ('south', 'north')}

    def fold(pair, out):
        """A walkway round two wings: outside their faces, and right across the gap between them."""
        (_, o0, n0, f0), (_, o1, n1, f1) = pair; k = np.linalg.solve(np.array([o0, o1]), np.array([o0 @ n0 + out, o1 @ n1 + out]))
        return shapely.make_valid(oriented(f0 - o0 * .5, f0 + o0 * out, k, f1 + o1 * out, f1 - o1 * .5, n1 - o1 * 7.5, n0 - o0 * 7.5)), k

    for i, (w, o, near, far) in enumerate(W):
        side = {'face': [], 'end': [], 'back': []}; u = (far - near) / np.hypot(*(far - near)); L = np.hypot(*(far - near))
        for a, b in _edges(w): n = np.array([(b - a)[1], -(b - a)[0]]) / np.hypot(*(b - a)); side['face' if n @ o > .7 else 'back' if n @ o < -.7 else 'end'].append((a, b))
        walls(side['face'] + side['back'], -1, DECKS[0], STONE, PIERS, DARK); walls(side['end'], -1, DECKS[0], SHADE | BLANK)
        for k in range(4):
            h0, h1 = DECKS[k], DECKS[k + 1]; r0, r1 = (np.floor(DECKS[k] / F) + 2) * F, np.floor(h1 / F + .01) * F     # a tall communal storey, then rows of flats
            walls(side['face'], h0 if k == 0 else np.floor(h0 / F) * F, r0, STONE, PIERS, GREY); walls(side['face'], r0, r1 if k < 3 else h1, FRAME, GRID, TEAL)
            walls(side['back'], h0, h1, WHITE, BANDS, DARK); walls(side['end'], h0, r0, SHADE | BLANK); walls(side['end'], r0, h1, WHITE | BLANK)
            at = lambda d, out: near + u * d + o * out
            for j, d in enumerate(np.arange(1.7, L - 1, 3.3)):       # painted panels beside the windows
                if (j + k + i) % 3: s.add(paint[k], _strip(at(d - .4, .12), at(d + .4, .12), o, z + r0, z + r1), 5.)
            if (i + k) % 3 != 2:                                     # a stack of balconies up the middle of the face
                c = L * (.42 if k % 2 else .56); q = oriented(at(c - 1.7, -.3), at(c + 1.7, -.3), at(c + 1.4, 1.3), at(c - 1.4, 1.3)); h = r1 - .4
                walls(list(_edges(q)), r0 + .3, h, FRAME, BALCONY, GREY); plate(q, h, .3, FRAME, fine=6.); lid(q, r0 + .3, FRAME, 6.); s.add(paint[k], _strip(at(c - 2.3, .25), at(c - 1.7, .25), o, z + r0, z + r1), 6.)
            if k: p = oriented(near - o * .3, far - o * .3, far + o * .6, near + o * .6); plate(p, h0 + .15, .5, SHADE, fine=8.)
        # pergola over the roof garden
        c0, c1 = near + u * .6, far - u * .4; deep = 4.6; top = HIGH - .5; h = DECKS[4]; ring = oriented(c0, c1, c1 - o * deep, c0 - o * deep); inner = shapely.buffer(ring, -.55, **mitre)
        s.add(STONE, _wall(ring, z + top - 1.3, z + top) + [t[::-1] for t in _cap(ring, z + top - 1.3)], 12.); lid(shapely.difference(ring, inner), top, 0xc9c3b8, 12.); lid(inner, top, 0x474c55, 12.)
        for j in np.linspace(0, 1, 7)[1:-1]: p = c0 + (c1 - c0) * j; s.add(0xaaa79f, _beam((*(p - o * .5), z + top + .05), (*(p - o * (deep - .5)), z + top + .05), .2), 3.)
        for j in range(4):
            p = c0 + (c1 - c0) * j / 3 + u * (.5 if j == 0 else -.5 if j == 3 else 0)
            for v in (.35, deep - .35): s.box(oriented(p - u * .5 - o * v - o * .35, p + u * .5 - o * v - o * .35, p + u * .5 - o * v + o * .35, p - u * .5 - o * v + o * .35), h, top - 1.3, 0xc9c3b8, fine=8.)
            for v in (-1.6, -1.1, 1.1, 1.6):                          # upright fins either side of each post
                if 0 < (p + u * v - c0) @ u < (c1 - c0) @ u: s.add(BROWN, _beam((*(p + u * v - o * .3), z + h), (*(p + u * v - o * .3), z + top - 1.3), .22), 4.)

    for c in core: walls(list(_edges(c)), -1, DECKS[4], WHITE, BANDS, DARK)

    for k, pair in pairs.items():
        for d in (*dict(south=south, north=north)[k], 4):
            p, tip = fold(pair, 1.5); h = DECKS[d]; plate(p if d == 4 else shapely.difference(p, shapely.buffer(flats, -.4)), h + .2, 1.2, BROWN, 0xb9a38a)
            f0, f1 = pair[0][3] + pair[0][1] * 1.4, pair[1][3] + pair[1][1] * 1.4; tip = tip - (pair[0][1] + pair[1][1]) * .05
            for a, b in ((f0, tip), (tip, f1)): s.add(0x5f5852, _strip(a, b, np.zeros(2), z + h + .2, z + h + 1.3), 5.)
            mid = (pair[0][2] + pair[1][2]) / 2
            for v in (-2.4, 0., 2.4): q = mid + s.r * v - s.f * (1 if k == 'south' else -1) * (1.5 + abs(v) * .3); s.add(int(s.rng.choice((0x4f7a3c, 0x5f8a45, 0x6a8f4a))), bush(*q, z + h + .2, 1.7, s.rng.uniform(2.6, 4.2), 6), 12.)

    # roof: a garden over the courtyards, and the tanks in their folded white wall
    deck = shapely.union_all([*wings, *core, shapely.Polygon([w[0].centroid.coords[0] for w in (*pairs['south'], *pairs['north'][::-1])]).convex_hull]); deck = max(shapely.get_parts(deck), key=shapely.area); plate(clean(deck, .4), DECKS[4], .8, BROWN, 0xb9a38a)
    e, n = s.r, -s.f; at = lambda x, y: hub + e * x + n * y           # s.f looks south, so s.r points east
    wall = oriented(*[at(*p) for p in ((-12.8, 7), (-10.4, 3.9), (10.4, 3.9), (12.8, 7), (17.2, -1.2), (12.6, -7.5), (10.6, -4), (-10.6, -4), (-12.6, -7.5), (-17.2, -1.2))]); h = DECKS[4]
    walls(list(_edges(wall)), h, HIGH, WHITE | BLANK); pit = shapely.buffer(wall, -.4, **mitre); lid(shapely.difference(wall, pit), HIGH, WHITE); lid(pit, HIGH - 2.2, 0xa9a8a3)
    s.add(0xd3d1ca, [t[::-1] for t in _wall(pit, z + HIGH - 2.2, z + HIGH)], 12.)
    for x, y in [(x, 0) for x in (-8, -4, 0, 4, 8)] + [(q * x, y) for q in (-1, 1) for x, y in ((12.4, 2.6), (13.4, -2.6))]: s.lathe(at(x, y), [(1.6, 0), (1.6, 1.7), (0, 2.)], HIGH - 2.2, 0xe9e9e6, 8, 6.)
    for x, y in ((-8, -8), (-3, -8.5), (3, -8), (8, -8.5), (-7, 7.5), (0, 8), (6, 7.5), (-18, 3), (18, 2)): s.add(int(s.rng.choice((0x4f7a3c, 0x5f8a45, 0x6a8f4a))), bush(*at(x, y), z + h, 2., s.rng.uniform(2.8, 4.6), 6), 12.)
    if link:                                                         # footbridges to the next tower
        x = max(((shapely.get_coordinates(c) - hub) @ e).max() for c in core)
        for d in DECKS[1:]: p = oriented(at(x - 1, -1.6), at(x + LINK, -1.6), at(x + LINK, 1.6), at(x - 1, 1.6)); plate(p, d + .2, .9, STONE, 0xb9a38a, 12.); s.add(0x5f5852, _wall(p, z + d + .2, z + d + 1.3), 6.)
    tone(s); return s.out(Walls)


def _strip(a, b, o, h0, h1):
    """An upright panel from a to b, facing o or, when that is nothing, seen from both sides."""
    q = [(*a, h0), (*b, h0), (*b, h1), (*a, h1)]; t = [(q[0], q[1], q[2]), (q[0], q[2], q[3])]; d = b - a; back = [v[::-1] for v in t]
    return t + back if not o.any() else t if d[1] * o[0] - d[0] * o[1] > 0 else back


FACTS = dict(high=HIGH, floors=FLOORS, year=2015, solid=-.4)


@landmark('hdb:88/142088', name='SkyVille @ Dawson, Block 88', **FACTS)
def block_88(geom, z): return tower(geom, z, (1,), (2, 3), (SALMON, OCHRE, ORANGE, OCHRE), True)


@landmark('hdb:87/141087', name='SkyVille @ Dawson, Block 87', **FACTS)
def block_87(geom, z): return tower(geom, z, (2, 3), (1,), (OLIVE, OCHRE, SALMON, ORANGE), True)


@landmark('hdb:86/141086', name='SkyVille @ Dawson, Block 86', **FACTS)
def block_86(geom, z): return tower(geom, z, (1, 2), (3,), (SALMON, OLIVE, OCHRE, OCHRE), False)


@landmark('hdb:85/141085', name='SkyVille @ Dawson car park', high=21.5, floors=7, year=2015, solid=-.4)
def car_park(geom, z):
    """Its roof is the estate's garden: lawns and close-set trees round paved paths and two rows of skylights."""
    s = Tower(geom, z, 172); g = clean(s.geom, .3); H = 21.5; s.solid.append(g); green = (0x4f7a3c, 0x5f8a45, 0x6a8f4a, 0x456f38)
    e = np.array(list(_edges(g))).reshape(-1, 4); s.walls.append((0x9b978f, e, np.full(len(e), z - 1), np.full(len(e), z + H), 7))
    s.add(0xc4b59e, _cap(g, z + H - 1), 30.); lawn = shapely.buffer(g, -2.2, join_style='mitre'); mid = s.at(0, 0)
    axis = lambda u, v, a, b: oriented(*(mid + s.r * (u + x * a / 2) - s.f * (v + y * b / 2) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))))
    lights = [axis(u, 0, 24, 3.6) for u in (-38, 4)]; paths = shapely.union_all([axis(-17, 0, 5, 90), axis(26, 0, 4, 90), axis(0, 8, 160, 2.5), *(shapely.buffer(p, 1.6) for p in lights)])
    lawn = shapely.difference(lawn, paths); s.add(0x7f9d58, _cap(lawn, z + H - .85), 20.)
    for p in lights:
        if g.contains(p): s.box(p, H - 1, H + .5, 0xd9dcdb, 0xa9b7bd, fine=10.)
    room = shapely.buffer(lawn, -1.4); shapely.prepare(room); x0, y0, x1, y1 = room.bounds
    for x in np.arange(x0, x1, 7.):
        for y in np.arange(y0, y1, 7.):
            q = np.array([x, y]) + s.rng.uniform(-1.6, 1.6, 2)
            if s.rng.random() < .8 and room.contains(shapely.Point(q)): r = s.rng.uniform(1.8, 3.); s.add(int(s.rng.choice(green)), bush(*q, z + H - .9, r, r * s.rng.uniform(1.4, 2.), 6), 12.)
    tone(s); return s.out(Walls)
