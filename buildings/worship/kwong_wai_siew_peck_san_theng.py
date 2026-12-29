"""Kwong Wai Siew Peck San Theng."""
import math
import numpy as np
import shapely
from shapely import affinity
from ..catalogue import place_of_worship
from ..kit.shapes import _beam, _quad
from ..kit.site import DARK, GOLD, Site, WHITE

STONE = 0xa7a49c
PST_RED = 0xb0524a
PST_STONE = 0x6d7072
PST_TILE = 0x4f7a5a
PST_YELLOW = 0xe6c64a


def spot(s, x, y):
    """Offsets that put a part at a map position instead of a fraction of the outline."""
    d = np.array([x, y]) - s.c; return dict(dx=float(d @ s.r), dy=float(d @ s.f))


def kiosk(s, x, y, r, h, tile, n=6, tiers=2):
    """A small open pavilion: red posts under stacked pointed roofs."""
    c = np.array([x, y])
    for i in range(n): a = 2 * math.pi * i / n; p = c + r * .82 * np.array([math.cos(a), math.sin(a)]); s.lathe(p, [(.2, -.6), (.2, h)], 0, PST_RED, 6, 8.)
    s.lathe(c, [(r, -2.), (r, .25), (0, .25)], 0, STONE, n)
    for k in range(tiers):
        q = r * (1 - .42 * k); b = h + k * 1.5; s.lathe(c, [(0, b - .1), (q * 1.25, b - .1), (q * 1.28, b + .1), (q * .75, b + .8), (q * .5, b + 1.5)], 0, tile, n)
    b = h + tiers * 1.5; q = r * (1 - .42 * (tiers - 1)) * .5; s.lathe(c, [(q, -.02), (q * .35, .7), (.12, 1.2), (.3, 1.5), (0, 2.)], b, tile, n)


def niches(s, a, b, H, piers=True):
    """One face of the columbarium: dark stone piers, long white-framed windows, cream bands and a tiled eave over each storey."""
    L = float(np.hypot(*(b - a))); t = (b - a) / L; o = np.array([t[1], -t[0]]); q = lambda u, v, h: (*(a + t * u + o * v), s.z + h)
    s.add(0xe6dcc2, _quad(q(0, 0, -1), q(L, 0, -1), q(L, 0, H), q(0, 0, H))); n = max(round(L / 6.4), 1); w = L / n
    for k in range(int(H // 3.7)):
        z = k * 3.7
        for i in range(n):
            u, v = i * w + .7, (i + 1) * w - .7; s.add(0xf0eee8, _quad(q(u - .15, .08, z + 1.1), q(v + .15, .08, z + 1.1), q(v + .15, .08, z + 3.05), q(u - .15, .08, z + 3.05)), 8.) if k else None; m = 4 if k else 1
            for j in range(m): d = (v - u) / m; s.add(0x5c4a40, _quad(q(u + j * d + .08, .14, z + (1.2 if k else .2)), q(u + (j + 1) * d - .08, .14, z + (1.2 if k else .2)), q(u + (j + 1) * d - .08, .14, z + 2.95), q(u + j * d + .08, .14, z + 2.95)), 5.)
        e = z + 3.7
        if e < H + .3: s.add(PST_TILE, _quad(q(0, 1.5, e - .65), q(L, 1.5, e - .65), q(L, 0, e), q(0, 0, e)) + _quad(q(0, 0, e - .7), q(L, 0, e - .7), q(L, 1.5, e - .7), q(0, 1.5, e - .7)))
    for i in range(n + 1): u = min(max(i * w, .35), L - .35); s.add(PST_STONE, _beam(q(u, .3, -1), q(u, .3, H), .7), 8.)


@place_of_worship('w703371061', 184)
def peck_san_columbarium(s):
    v = shapely.get_coordinates(s.geom)[:-1]; near = lambda x, y: v[np.argmin(np.hypot(*(v - (x, y)).T))]
    N, S = [near(*p) for p in ((29039.5, 36424.4), (29076.1, 36455.1), (29167.7, 36448.3), (29201.3, 36408.))], [near(*p) for p in ((29069.8, 36388.4), (29095.4, 36409.4), (29147.9, 36404.9), (29168.9, 36379.9))]
    n = 6; rung = lambda k: [a + (b - a) * k / n for a, b in zip(N, S)]; eave = lambda k: 7.4 + 1.5 * (n - 1 - k); s.solid.append(s.geom); roof, pale = 0x4c6f73, 0xc3cac4
    for k in range(n):                                                             # six long bands, folded twice, each a step lower than the one behind
        A, B, h = rung(k), rung(k + 1), eave(k); up = lambda p, z: (*p, s.z + z)
        for i in range(3):
            s.add(roof, _quad(up(A[i], h + .7), up(B[i], h), up(B[i + 1], h), up(A[i + 1], h + .7))); s.add(pale, _quad(up(B[i], h - 1.5), up(B[i + 1], h - 1.5), up(B[i + 1], h), up(B[i], h)) if k < n - 1 else [])
            m = max(round(float(np.hypot(*(A[i + 1] - A[i]))) / 7.5), 1)
            for j in range(m + 1): p, q = A[i] + (A[i + 1] - A[i]) * j / m, B[i] + (B[i + 1] - B[i]) * j / m; s.add(pale, _beam(up(p, h + .75), up(q, h + .08), .22), 8.)
        niches(s, A[0], B[0], h); niches(s, B[3], A[3], h)
    for i in range(3): niches(s, S[i], S[i + 1], eave(n - 1)); niches(s, N[i + 1], N[i], eave(0))
    a, b = (N[1] + N[2]) / 2, (S[1] + S[2]) / 2; f = (b - a) / np.hypot(*(b - a)); r = np.array([-f[1], f[0]])
    for k in range(n): p, q = a + (b - a) * k / n, a + (b - a) * (k + 1) / n; s.box(shapely.Polygon([p - r * 2.4, p + r * 2.4, q + r * 2.4, q - r * 2.4]), eave(k) - 1.6, eave(k) + 1.5, 0xe9e7e0)      # the white stair through the middle
    s.box(shapely.Polygon([b - r * 8 - f, b + r * 8 - f, b + r * 8 + f * 4, b - r * 8 + f * 4]), -1, 8.6, 0xeceae3); [s.add(PST_RED, _beam((*(b + r * u + f * 4.2), s.z), (*(b + r * u + f * 4.2), s.z + 8), .7), 6.) for u in (-7, -2.6, 2.6, 7)]
    for x, y in ((29092.5, 36396.5), (29142.5, 36392.5)):                            # round burners for paper offerings
        c = np.array([x, y]); s.lathe(c, [(7., -1.5), (7., .15), (0, .15)], 0, 0xb9b7b0, 16); s.lathe(c, [(2.6, -.6), (2.6, 4.2)], 0, 0xc9a24a, 12)
        for i in range(8): t = i * math.pi / 4; s.lathe(c + 4.2 * np.array([math.cos(t), math.sin(t)]), [(.25, -.6), (.25, 4.6)], 0, PST_RED, 6, 8.)
        for r0, z in ((5.4, 4.5), (3.6, 6.1), (2., 7.6)): s.lathe(c, [(0, z - .05), (r0, z - .05), (r0 + .05, z + .15), (r0 * .7, z + .8), (r0 * .55, z + 1.6)], 0, 0xc9794a, 12)
        s.lathe(c, [(1.1, 9.1), (.3, 10.), (.4, 10.4), (0, 11.)], 0, 0xc9794a, 12)


@place_of_worship('w453720587', 184)
def peck_san_temple(s):
    W, D = 2 * s.A, 2 * s.D; t, r, y = PST_TILE, PST_RED, PST_YELLOW
    s.box(s.square(0, -.44, W * .94, D * .5), -1, 5.8, y); s.windows(s.square(0, -.44, W * .94, D * .5), 1.4, 4., 1.8, 2.8, 0x55504a, 'square', trim=WHITE); s.swallow(0, -.44, W * .94, D * .5, 5.8, 4.4, t, 0x7f9f7c, y, 1.1, True)
    for x in (-.8, .8): s.box(s.square(x, .24, W * .17, D * .36), -1, 4.2, y); s.swallow(x, .24, W * .17, D * .36, 4.2, 1.4, t, 0x7f9f7c, y, .3, False, over=.5)
    s.box(s.square(0, .72, W * .94, D * .22), -1, 4.2, y); s.windows(s.square(0, .72, W * .94, D * .22), 1.2, 3.2, 1.8, 2.6, 0x55504a, 'square', trim=WHITE); s.swallow(0, .72, W * .94, D * .22, 4.2, 2.2, t, 0x7f9f7c, y, .9, False)
    g = s.square(0, .98, 11., 5.); s.box(g, 4.2, 9., r)                             # the entrance: tall red piers, a white plaque and roofs in steps
    for u in (-5.2, -3., 3., 5.2): s.add(r, _beam(s.P(s.at(0, 1), u, 2.4, -1), s.P(s.at(0, 1), u, 2.4, 9.), .8), 10.)
    s.face(0, 1, 0, .2, 3.9, 5., DARK, 'square', 1.9); [s.face(0, 1, u, 5.4, 6.8, 2.9, 0xf0ede4, 'square', 2.3) for u in (-3.4, 0, 3.4)]
    for u in (-4., 4.): s.swallow(0, .98, 5., 5.4, 8.2, 1.5, t, 0x7f9f7c, r, 1.1, False, dx=u, over=.9)
    s.box(s.square(0, .98, 4.4, 5.4), 7, 11., r); s.face(0, 1, 0, 7.6, 10.7, 2.2, 0xf0ede4, 'square', 2.5); s.swallow(0, .98, 5., 5.6, 11., 1.6, t, 0x7f9f7c, r, .9, False, over=1.)
    for i in range(6): s.box(s.square(0, 1, 9., 2.6 + .5 * (6 - i), 0, 2.4), -1, .15 * (i + 1), 0xc3a892)
    kiosk(s, 29083., 36379.5, 3.6, 3.4, 0xc9794a)


@place_of_worship('w453720594', 184)
def fu_de_ci(s):
    k = lambda f: affinity.scale(s.geom, f, f); t, r = PST_TILE, PST_RED; g = k(.84); s.box(g, -1, 4.4, PST_YELLOW); s.windows(g, .3, 3.4, 2.2, 1.6, 0x4a3b34, 'square'); s.hip(s.geom, 4.4, 2.2, t, 1.2, .5)
    for p in shapely.get_coordinates(k(.96))[:-1]: s.lathe(p, [(.3, -1), (.3, 4.4)], 0, r, 8, 10.)
    for f, z, rise, slope in ((.62, 7.4, 1.7, .55), (.4, 9.9, 6., 1.25)): q = k(f); s.box(q, z - 2.4, z, r, t); s.windows(q, z - 1.1, z - .3, 1.2, .8, 0xe0c878, 'square'); s.hip(q, z, rise, t, 1., slope)
    c = np.array(s.geom.centroid.coords[0]); s.lathe(c, [(.5, 0), (.75, .5), (.3, 1.), (.4, 1.5), (0, 2.2)], 16.3, GOLD, 8)
    m = np.array([29193., 36353.])                                                 # the ancestors' monument beside it
    for i, q in enumerate((13.5, 12.6, 6.4, 5.4, 4.6)): s.lathe(m, [(q, -1.5), (q, .8 + .2 * i), (0, .8 + .2 * i)], 0, 0xa3a29e if i < 2 else 0x76777a, 8)
    b = lambda w, z: [s.P(m, a * w, c * w, z) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for w0, z0, w1, z1, col in ((1.7, 1.6, 1.4, 2.8, 0xd9d6cd), (1.35, 2.8, .85, 14.6, 0x3d4146), (.85, 14.6, .3, 15.2, 0x3d4146), (.3, 15.2, 0, 15.2, 0x3d4146)): p, q = b(w0, z0), b(w1, z1); s.add(col, [x for i in range(4) for x in _quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i])], 12.)
    for i in range(11): z = 11.8 - i * .72; v = 1.35 - .5 * (z - 2.4) / 12.2 + .06; s.add(GOLD, _quad(s.P(m, -.24, v, z), s.P(m, .24, v, z), s.P(m, .24, v, z + .5), s.P(m, -.24, v, z + .5)), 3.)


@place_of_worship('w357429423', 184)
def peck_san_office(s):
    g, wall, glass, red, tile = s.fit(.3), 0xb4b5b4, 0x4f8580, 0xa8423c, 0xcf8048; s.box(g, -1, 6., wall); s.box(shapely.buffer(g, -.25, join_style='mitre'), 6., 9.2, glass)
    for h in (6., 7.6, 9.): s.box(shapely.buffer(g, .06, join_style='mitre'), h, h + .16, red, fine=6.)
    s.windows(g, 6.2, 8.9, 1.7, .14, glass, 'square', trim=red)
    for u, h in ((8.6, 4.4), (6.2, 3.2)): [s.face(0, 1, e * u, h, 6.1, 2.5, 0xe8e6e0, 'square', .12) or s.face(0, 1, e * u, h + .25, 6.1, 2.1, glass, 'square', .2) for e in (-1, 1)]       # glass steps down towards the door
    s.box(s.square(0, 1, 8., 1.6), -1, 6.4, 0xdedcd6); s.face(0, 1, 0, 0, 5.6, 6., 0x6a6d70, 'square', .9); s.face(0, 1, 0, .2, 4., 3.4, red, 'square', 1.); s.face(0, 1, 0, .2, 3.8, 2.8, DARK, 'square', 1.06)
    for i in range(6): s.box(s.square(0, 1, 14., 4.4 - .5 * i, 0, 1.), -1, .15 * (i + 1), 0xbdbab2)
    s.box(shapely.buffer(g, .8, join_style='mitre'), 9.2, 10.1, 0xe6e3da); s._ring(2 * s.A * .62, 2 * s.D * .62, 2 * s.A, 2 * s.D, s.c, 10.1, 2.6, 1.9, tile, .5, 0xb0603a)
    q = s.square(0, 0, 2 * s.A * .6, 2 * s.D * .6); s.box(q, 11.6, 13.4, 0xe6e3da); s._ring(.6, .6, 2 * s.A * .6, 2 * s.D * .6, s.c, 13.4, 4., 1.6, tile, .6, 0xb0603a); s.lathe(s.c, [(.5, 0), (.7, .5), (.2, 1.), (0, 1.6)], 17.3, GOLD, 8)
    s.box(shapely.Polygon([(29238.5, 36411.7), (29235., 36371.7), (29241.6, 36364.), (29261.3, 36362.5), (29268.5, 36369.1), (29271.6, 36409.1)]), -1.5, .12, 0xa9a69f)      # the paved forecourt
    for x, y in ((29234.5, 36429.5), (29274., 36427.5)): p = spot(s, x, y); b = s.square(0, 0, 8.5, 13., **p); s.box(b, -1, 4.6, 0xdedbd2, 0x5b4d47); s.windows(b, 1., 3.4, 1.8, 1.2, 0x55606a, 'square')
    c = np.array([29295.7, 36454.])            # the archway stands across the drive, so its length runs with the front
    turn = Site(affinity.rotate(shapely.box(c[0] - 12, c[1] - 1.6, c[0] + 12, c[1] + 1.6), 85.8), s.z, 94)
    for u, h in ((-10.6, 5.6), (-5., 8.4), (5., 8.4), (10.6, 5.6)): turn.box(turn.square(0, 0, 1.3, 1.3, dx=u), -1, h, 0xa9a49b); turn.box(turn.square(0, 0, 1.9, 2.4, dx=u), -1, 1.4, 0xe0ddd4)
    turn.box(turn.square(0, 0, 10., .8), 5.6, 8.4, 0xc9a24a); turn.box(turn.square(0, 0, 10., 1.), 8., 8.8, red); [turn.box(turn.square(0, 0, 5.6, .8, dx=u), 3.8, 5.6, 0xc9a24a) or turn.box(turn.square(0, 0, 5.6, 1., dx=u), 5.3, 6., red) or turn.swallow(0, 0, 6.4, 2.6, 6., 1.3, PST_TILE, 0x7f9f7c, red, .5, False, dx=u) for u in (-7.8, 7.8)]
    [turn.face(0, 0, 0, 6.1, 7.6, 7.2, 0xf0ede4, 'square', .5, back=e) or turn.face(0, 0, 0, 6.35, 7.35, 5.6, 0x3d4a48, 'square', .56, back=e) for e in (False, True)]; turn.swallow(0, 0, 11.4, 3.2, 8.8, 2., PST_TILE, 0x7f9f7c, red, .8, True)
    for (rgb, fine), v in turn.part.items(): s.add(rgb, v, fine)


def gallery(s, roof, x, y, high=4.4):
    """One curved wing beside the forecourt: white walls, a pitched roof, and a small tiled gate in the fence that closes its garden."""
    s.box(s.geom, -1, high, 0xeeece6); s.windows(s.geom, 1.2, 3.4, 1.1, 1.5, 0x4d5257, 'square'); s.hip(s.geom, high, 1.5, roof, .9, .32); t, w = 0xb8674e, 0xf0eee8
    for u, h, k in ((-3.9, 3.5, 2.6), (0, 4.4, 5.2), (3.9, 3.5, 2.6)): p = spot(s, x, y); p['dx'] += u; s.box(s.square(0, 0, k, .7, **p), h - .9, h, w); s.swallow(0, 0, k, 1.5, h, .7, t, t, w, .25, False, over=.3, **p); [s.box(s.square(0, 0, .55, .7, p['dx'] + e * k / 2, p['dy']), -1, h, w) for e in (-1, 1)]
    for e in (-1, 1):
        p = spot(s, x, y); p['dx'] += e * 9.; s.box(s.square(0, 0, 7.2, .3, **p), -1, .7, w); s.box(s.square(0, 0, 7.2, .4, **p), 2.2, 2.5, w)
        for i in range(4): s.box(s.square(0, 0, .4, .4, p['dx'] - 3.4 + i * 2.27, p['dy']), 0, 2.4, w, fine=8.)


@place_of_worship('w504335075', 94)
def peck_san_gallery(s): gallery(s, 0xb06049, 29235., 36403.)


@place_of_worship('w504335076', 274)
def peck_san_east_wing(s): gallery(s, 0x5d5955, 29267., 36400.); kiosk(s, 29247., 36338., 3.6, 3.4, 0xc9794a)
