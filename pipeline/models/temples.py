"""Large temple and mosque complexes, built up hall by hall. Each hall stands where an aerial view shows it, because the map gives one outline for the whole
complex; walls, colours and storeys follow photos taken from the ground. The entries join PHOTO in places.py and work the same way.
Beeh Low See, Hong Lai Sze and Punggol Joint Temple follow the aerial view alone."""
import math
import numpy as np
import shapely
from models.shapes import _beam, _quad
from models.places import of, hindu, PASTEL, WHITEST
from models.worship import *

GTILE, OTILE, BLACK, RIDGE, RED, GRANITE = 0x2f5a4a, 0xc8743a, 0x43474a, 0x8fa88c, 0xa8433a, 0xb9b8b2


def wing(s, x, y, w, d, front, dx=0., dy=0.):
    """One building of the complex: w wide and d deep, centred on a map position and facing a bearing. dx and dy shift it to its right and to its front."""
    a = math.radians(front); f = np.array([math.sin(a), math.cos(a)]); r = np.array([-f[1], f[0]]); c = np.array([x, y]) + r * dx + f * dy
    t = Site(shapely.Polygon([c + r * u * w / 2 + f * v * d / 2 for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), s.z, float(front), 1, True); t.part, t.walls, t.solid = s.part, s.walls, s.solid; return t


def roofed(s, x, y, w, d, front, h, tile, wall, rise=None, tip=.8, ridge=RIDGE, post=RED, dragons=False, win=True, **k):
    """A plain hall with a hollow tiled roof whose ridge runs across its front."""
    t = wing(s, x, y, w, d, front, **k); t.box(t.geom, -1.5, h, wall)
    if win: [t.windows(t.geom, q + .9, q + 2.9, 1.7, 1.7, 0x5a5550, 'square', trim=post) for q in np.arange(0, h - 2.9, 3.6)]
    t.swallow(0, 0, w, d, h, rise or min(d * .3, 5.), tile, ridge, wall, tip, dragons, over=1.1); return t


def gateway(s, x, y, front, tile, post, w=14., h=6.4, plaque=0x3a4a48, wall=WHITE):
    """A temple archway of three bays, the middle one taller."""
    t = wing(s, x, y, w, 1.6, front); k = w / 14
    for u, q in ((-6.4, h * .68), (-2.9, h), (2.9, h), (6.4, h * .68)): t.box(t.square(0, 0, .9, .9, dx=u * k), -1.5, q, post)
    t.box(t.square(0, 0, 5.8 * k, .7), h - 2.1, h, wall); [t.face(0, 0, 0, h - 1.7, h - .6, 4. * k, plaque, 'square', .4, back=b) for b in (False, True)]; t.swallow(0, 0, 7. * k, 2.4, h, 1.5, tile, RIDGE, post, .8, True)
    for u in (-4.65, 4.65): t.box(t.square(0, 0, 3.5 * k, .6, dx=u * k), h * .68 - 1.3, h * .68, wall); t.swallow(0, 0, 4.4 * k, 2., h * .68, 1.1, tile, RIDGE, post, .5, False, dx=u * k)


def canopy(s, x, y, w, d, front, h, rgb, rise=.8, stripe=None):
    """A metal or canvas shelter on thin posts."""
    t = wing(s, x, y, w, d, front); t.gable(0, 0, w, d, h, rise, rgb, over=.3)
    if stripe: [t.box(t.square(0, 0, .8, d, dx=u), h + rise * (1 - abs(u) / (w / 2)) - .2, h + rise * (1 - abs(u) / (w / 2)) + .12, stripe) for u in np.arange(-w / 2 + 1.2, w / 2 - .6, 2.4)]
    for u in (-1, 1):
        for v in np.linspace(-1, 1, max(int(d // 8), 2)): t.lathe(t.at(u * .96, v * .96), [(.14, -1), (.14, h)], 0, 0xd8d8d4, 6, 8.)


def steps(s, x, y, w, front, n, run, rgb):
    for i in range(n): t = wing(s, x, y, w, run * (n - i) * 2, front); t.box(t.geom, -1.5, .16 * (i + 1), rgb)


@of('w136466915', 183)
def beeh_low_see(s):
    F, cream, brown = 183., 0xddd2b4, 0x85402f
    roofed(s, 21346, 35694.5, 36, 45, F, 7.5, brown, 0xe6dcc4, 5.5, .5, 0xa86a50); roofed(s, 21344, 35680, 13.6, 14, F, 6., OTILE, RED, 3., .9, 0xe0b070, dragons=True, dy=3.)
    roofed(s, 21371.6, 35705, 10, 24, F, 5.5, OTILE, 0xe6dcc4, 2.4, .6, 0xe0b070); roofed(s, 21384, 35706, 13, 23, F, 4.6, brown, 0xe6dcc4, 2.4, .2, 0xa86a50)
    for x, y, w, d, h in ((21364.4, 35732.5, 71, 31, 6.), (21315, 35707, 23, 64, 5.4)): t = wing(s, x, y, w, d, F); t.box(shapely.buffer(t.geom, -.8), -1.5, h, 0xe9e2d0); t.windows(shapely.buffer(t.geom, -.8), .8, 3.4, 2.4, 1.4, 0x6a625a, 'square'); t.gable(0, 0, w, d, h, 1.6, cream, 0xe9e2d0, along='x' if w > d else 'y', over=.4)
    roofed(s, 21317.5, 35741, 19, 8.5, F - 180, 7.6, OTILE, RED, 2.8, 1.1, 0xe0b070, dragons=True)


@of('w169517713', 41)
def seu_teck_sean_tong(s):
    F, c, w, brick = 41., (30046., 35635.), 0xeceae4, 0x9c4c3e
    for e in (-1, 1): roofed(s, *c, 53, 9.5, F + 90 * e, 6., GTILE, w, 2.6, .5, dy=18.)
    roofed(s, *c, 44, 16, F, 8.4, GTILE, w, 4., .8, dy=-17.); t = wing(s, *c, 28, 24, F, dy=9.); t.palace(0, 0, 25, 20, 7., GTILE, RIDGE, w, 2, 3., RED, tip=1.); t = wing(s, *c, 44, 5, F, dy=23.); t.box(t.geom, -1.5, 4.6, brick); t.swallow(0, 0, 44, 5, 4.6, 1.6, GTILE, RIDGE, brick, .7, False)
    canopy(s, 30042.7, 35629.5, 20, 6.5, F, 8.6, 0xe9ecec)
    t = wing(s, 30032, 35594, 36, 26, F); t.box(t.geom, -1.5, 15.4, 0xf0eee8); [t.windows(t.geom, h, h + 1., 3.4, .5, 0x5d666a, 'square') for h in (3.4, 7., 10.6, 13.6)]      # the tall hall behind, white with grey fins under a green roof
    for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1)):
        for u in np.linspace(-.95, .95, 7): t.box(t.square(a + (u if not a else 0), b + (u if not b else 0), .7, .7), -1.5, 15.4, 0xc9cbca, fine=12.)
    t._ring(22, 13, 36, 26, t.c, 15.4, 2.6, 2.4, 0x38684c, 1., RIDGE); t.box(t.square(0, 0, 22, 13), 15.4, 18.2, 0xd8dcd6, 0x54666c)
    x, y = 30066., 35657.6; gateway(s, x, y, F, BLACK, RED, 16., 8.4, wall=0xc8a15a); steps(s, x + 1.3, y + 1.5, 18, F, 9, 1.1, brick)


@of('w302888313', 119)
def pu_ti(s):
    F, ochre, tile = 119., 0xd9a552, 0x56704a
    t = wing(s, 35036, 40278, 31, 30, F); t.palace(0, 0, 28, 27, 9., tile, RIDGE, ochre, 2, 3., RED, tip=1.4, run=2.4, dragons=True)
    roofed(s, 35045, 40268.5, 27, 12, F, 6.4, tile, ochre, 3.2, 1.2, dragons=True, dy=2.); roofed(s, 35041.4, 40295, 14, 27, F, 6.4, tile, ochre, 2.8, .9); roofed(s, 35023, 40258.5, 14, 24, F, 6.4, tile, ochre, 2.8, .9)
    for x, y, r in ((35019, 40309, 9.6), (34999.6, 40271.5, 9.2)): t = wing(s, x, y, 2, 2, F); t.pagoda(0, 0, r, 2, 5., tile, ochre, RIDGE, 8, .62, 2.6)
    t = wing(s, 35003, 40294, 28, 30, F); t.box(t.geom, -1.5, 25., 0xf0eee8, 0xc9c8c2); [t.windows(t.geom, h, h + 1.7, 2.2, 1.6, 0x5d666a, 'square') for h in np.arange(1.6, 24, 3.5)]; t.box(shapely.buffer(t.geom, .35, join_style='mitre'), 24.4, 25.8, 0xdedbd2); t.skirt(27, 29, t.c, 25.2, 1.4, 1.8, tile, .7, RIDGE)      # the columbarium
    q = wing(s, 35005.7, 40292, 2, 2, F); q.lathe(q.c, [(4., 0), (4., 2.8), (5.6, 2.8), (3., 4.4), (3., 6.6), (4.4, 6.6), (.5, 9.), (.3, 11.), (0, 12.)], 25.2, tile, 8)
    gateway(s, 35064, 40256, F, tile, RED, 17., 7.6, 0xcaa03c, ochre)


@of('w547094074', 56)
def hai_inn(s):
    A, B, red, orange, white = 48., 56., 0x7d3b32, 0xc46a3a, 0xf0ece4
    t = wing(s, 16973.7, 39827.7, 33, 27, A); t.box(shapely.buffer(t.geom, -1.4), -1.5, 7.5, white); t.windows(shapely.buffer(t.geom, -1.4), 1, 5.6, 2.4, 1.6, 0x5a4a44, 'square', trim=0x8a4a3c); t.palace(0, 0, 29, 23, 6.6, red, 0xa86a50, white, 2, 2.8, RED, tip=1.)
    t = wing(s, 16952, 39811.8, 14, 35, A); t.box(t.geom, -1.5, 13.6, white, 0x7d9a78); [t.windows(t.geom, h, h + 1.9, 2., 1.3, 0x5f6a70, 'square', trim=0xb0603f) for h in (1, 4.4, 7.8, 11.)]; [t.box(shapely.buffer(t.geom, .3, join_style='mitre'), h, h + .5, 0xb0603f) for h in (3.4, 6.9, 10.3, 13.4)]
    [t.hip(t.square(0, v, 15, 5), 13.9, 2., red, .8, .6) for v in (-.86, .86)]; canopy(s, 16982.4, 39810.6, 20, 17, A, 6., 0xf4f4f0, 1.4); canopy(s, 17016, 39790.7, 34, 44, 70., 7., 0xf4f4f0, 3.4)
    roofed(s, 16980, 39779, 37, 12, B - 180, 8.8, orange, white, 3.6, 1., 0xd9a070); roofed(s, 16980, 39779, 11, 14, B - 180, 11., orange, white, 3.8, 1., 0xd9a070)
    t = wing(s, 16995, 39785, 24, 19, B); t.palace(0, 0, 21, 16, 6.4, orange, 0xd9a070, white, 2, 2.8, RED, tip=1.2, dragons=True); t = wing(s, 16993, 39768, 20, 14, B); t.box(t.geom, -1.5, 5.4, white, 0x8aa07c); gateway(s, 17003, 39797, B, orange, white, 14., 6.8)


@of('w547094072', 90)
def hai_inn_pagoda(s): s.lathe(s.c, [(11.6, -1.5), (11.6, 1.), (0, 1.)], 0, GRANITE, 8); s.pagoda(0, 0, 8.6, 7, 4., 0xc8683a, 0xf0ece4, 0xe2b070, 8, .92, 6.)


@of('w547094071', 90)
def hai_inn_bell(s): s.pagoda(0, 0, 5.2, 2, 4., 0x7d3b32, 0xf0ece4, 0xd9a070, 8, .72, 3.)


@of('w172748981', 210)
def buddhist_lodge(s):
    clay, stone, tile, F = 0xa8583c, 0xcfcbc0, 0x565d5e, 226.
    t = wing(s, 28639, 30761, 26.5, 38, 183.); t.box(t.geom, -1.5, 19.5, clay); [t.windows(t.geom, h, h + 1.8, 2.4, 2.2, 0x4a5055, 'square', trim=stone) for h in (1.4, 5., 8.6, 12.2, 15.6)]; t.gable(0, 0, 26.5, 38, 19.5, 6., tile, clay, 'y', 1.4, 0xc9a05c); [t.box(shapely.buffer(t.geom, .3, join_style='mitre'), h, h + .5, stone) for h in (4.2, 19.)]
    for v in np.linspace(-.97, .97, 7): [t.box(t.square(e, v, .9, .9), -1.5, 19.5, stone, fine=14.) for e in (-1, 1)]
    t = wing(s, 28666, 30737.5, 28, 21, F); t.box(t.geom, -1.5, 16., 0xdedbd2, 0x9fae90); [t.windows(t.geom, h, h + 1.8, 2.4, 1.4, 0x4a5055, 'square') for h in (1.2, 4.8, 8.4, 12.)]; t.box(shapely.buffer(t.geom, .3, join_style='mitre'), 15.6, 16.8, stone); q = t.c
    for i in range(6): a = i * math.pi / 3; t.lathe(q + 3.8 * np.array([math.cos(a), math.sin(a)]), [(.3, 0), (.3, 4.2)], 16., 0x7c3c38, 6, 8.)
    t.lathe(q, [(0, -.1), (5.8, -.1), (5.9, .15), (3.6, 1.1), (2., 1.9), (0, 3.2)], 20.2, tile, 6); t.lathe(q, [(1.6, 0), (1.8, 1.), (.9, 2.6), (.5, 3.6), (0, 4.)], 16., GOLD, 8, 8.)
    t = wing(s, 28646.5, 30731, 19, 15, F); t.box(t.geom, -1.5, 11.5, clay); [t.box(t.square(u, 1, 1.5, 1.2), -1.5, 11.5, stone) for u in (-.92, -.42, .42, .92)]; t.face(0, 1, 0, .2, 4.4, 5., 0x6e3a30, 'square', .4); t.face(0, 1, 0, 8.6, 10.4, 3.4, GOLD, 'square', .3)
    t.swallow(0, 1, 15, 5, 5.2, 1.9, tile, 0xb0604a, clay, .9, True, over=1.4); t.swallow(0, 0, 19, 15, 11.5, 4., tile, 0xb0604a, clay, 1.2, True, over=1.5); gateway(s, 28637, 30720, F, 0x8d9692, GRANITE, 12., 5.6, 0x5c6462, GRANITE)
    t = wing(s, 28658.5, 30771, 10, 15, 183.); t.box(t.geom, -1.5, 9., stone, 0xb4b2aa); t.windows(t.geom, 5.2, 8., 2., 1.6, 0x4a5055, 'square')


@of('w117041967', 23)
def tse_tho_aum(s):
    F, tile, wall = 23., 0x28605a, 0xeee2cc; t = wing(s, 28515.7, 38246.4, 27, 27, F); h = 0.                      # the columbarium tower: six floors, each under its own eave
    for k in range(6): w = 25 - 1.3 * k; b = t.square(0, 0, w); t.box(b, h - 1.5 * (k == 0), h + 3.9, 0xf0ece2); t.windows(b, h + 1., h + 2.9, 1.7, 1.2, 0x8a3e36, 'square'); t._ring(w - 1.6, w - 1.6, w, w, t.c, h + 3.5, .9, 1.9, tile, .7, RED); h += 3.9
    t._ring(.8, .8, 18.4, 18.4, t.c, h, 6., 2.2, tile, 1.2, RED); t.lathe(t.c, [(.9, -.4), (.5, .6), (1., 1.1), (.4, 1.8), (.7, 2.3), (.2, 3.4), (0, 4.6)], h + 6., 0xc4574a, 8)
    for x, y, w, d, hh, tier in ((28560, 38226.4, 26, 19, 6.6, 2), (28548, 38203.7, 28, 18, 6.4, 1)): t = wing(s, x, y, w, d, F); t.palace(0, 0, w - 3, d - 3, hh, tile, RED, wall, tier, 2.8, RED, tip=1.1, dragons=tier > 1)
    for x, y, d in ((28532, 38227, 43), (28579, 38206.6, 41)): roofed(s, x, y, d, 13, F + 90, 7.4, tile, wall, 4., .9, RED)
    gateway(s, 28577, 38246, F, tile, GRANITE, 15., 8., 0x5d6a74); canopy(s, 28567, 38240, 10, 7, F, 4.6, 0xf0ece6, .8, 0xc4574a)


@of('w169957508', 358)
def hong_lai_sze(s):
    F = 358.; t = wing(s, 34000.5, 36812, 22, 29, F); s.box(shapely.buffer(t.geom, 1.2, join_style='mitre'), -1.5, 1.1, GRANITE); t.palace(0, 0, 18, 24, 7.2, OTILE, 0xe0b070, 0xe9dfc8, 2, 3., RED, tip=1.5, run=2.4, dragons=True); steps(s, 34000, 36828, 12, F, 6, .5, GRANITE)
    canopy(s, 34016.6, 36812, 10, 25, F, 5., 0xe08f80, 1.2, 0xf0ece6); canopy(s, 34026.5, 36814, 9.5, 27, F, 5.4, 0xf0ece6, 1.2, 0xe08f80); canopy(s, 33988.5, 36800, 9, 12, F, 4.4, 0xf0f0ec, .8)


@of('w700265587', 129)
def central_sikh(s):
    F, w, blue, glass = 129., 0xf0f0ee, 0x2f4c86, 0x4f9a8a; t = wing(s, 31027.5, 33451.5, 23, 34, F)
    t.box(t.geom, -1.5, 12.5, w, 0xc4c6c6); t.box(shapely.buffer(t.geom, .3, join_style='mitre'), 11.8, 12.3, 0xdadada)
    for x, y in ((-1, 1), (1, 1), (-1, -1), (1, -1)):                              # a small domed kiosk on each corner
        t.box(t.square(x * .88, y * .9, 4.2), -1.5, 13., w); c = t.at(x * .88, y * .9); [t.box(t.square(x * .88, y * .9, .7, .7, a * 1.5, b * 1.5), 13., 15.6, w) for a in (-1, 1) for b in (-1, 1)]; t.box(t.square(x * .88, y * .9, 4.6), 15.6, 16., w); t.dome(x * .88, y * .9, 1.8, 16., w, 'round', 0., w, 1.7, False); t.lathe(c, [(1.2, 0), (.3, .8), (.1, 2.), (0, 2.)], 17.2, GOLD, 8, 8.)
    t.box(t.square(0, 1, 15.5, 1.4), -1.5, 13.4, w); n = 7                          # the scalloped front with its name in blue
    for i in range(n): u = (i - 3) * 1.9; t.face(0, 1, u, 12.4, 13.4 + 2.2 * math.cos(u / 7.4 * 1.3), 2.2, w, 'arch', .75); t.face(0, 1, u, 12.4, 13.4 + 2.2 * math.cos(u / 7.4 * 1.3), 2.2, w, 'arch', .6, back=True)
    t.face(0, 1, 0, 13., 13.8, 7.6, blue, 'square', .82); t.face(0, 1, 0, 10.7, 12., 2., GOLD, 'arch', .85)
    for u in (-5., 0, 5.): t.face(0, 1, u, 5.7, 10., 3., blue, 'arch', .8); t.face(0, 1, u, 6.1, 9.4, 2.2, w, 'arch', .84); t.face(0, 1, u, 6.4, 8.9, 1.7, glass, 'square', .88); t.face(0, 1, u, 1.4, 3.6, 2.6, glass, 'square', .8)
    t.box(t.square(0, 1, 15.6, 1.9), 4.6, 4.95, blue)
    for e in (-1, 1):
        for v in (-.55, -.15, .25, .6): q = t.at(e, v); g = lambda a, h, o=.12: (*(q + t.f * a + t.r * e * o), t.z + h); [t.add(rgb, t._opening(lambda a, h, o=o: g(a, h, o), ww, h0, h1, 'arch'), 5.) for rgb, ww, h0, h1, o in ((blue, 1.4, 5.7, 10., .1), (glass, 1., 6.2, 9.4, .16), (glass, 1.1, 1., 3.6, .1))]
    c = t.at(0, .28); t.lathe(c, [(8.6, 0), (8.6, 3.4)], 12.5, w, 16); [t.lathe(c, [(8.7, 0), (8.7, .4)], 12.5 + k, blue if k else w, 16, 10.) for k in (0, 3.)]
    for i in range(16): a = (i + .5) * math.pi / 8; d = np.array([math.cos(a), math.sin(a)]); q = np.array([-d[1], d[0]]); m = c + d * 8.55; t.add(0x59646a, _quad(*[(*(m + q * u), t.z + h) for u, h in ((-.8, 13.2), (.8, 13.2), (.8, 15.1), (-.8, 15.1))]), 6.)
    t.lathe(c, [(9.1 * a, 7.6 * b) for a, b in ROUND], 15.9, w, 24); t.lathe(c, [(9.2, 0), (8.9, 1.7), (8.86, 1.7)], 15.9, GOLD, 24); t.lathe(c, [(2.8, 0), (1.5, .9), (.5, 1.8), (.7, 2.3), (.2, 3.2), (0, 5.)], 23., GOLD, 12)
    t = wing(s, 31010, 33468, 24, 14, F); t.box(t.geom, -1.5, 9.6, w, 0x5f8088); [t.windows(t.geom, h, h + 1.9, 2., 1.4, glass, 'square') for h in (1, 4.6)]
    t = wing(s, 30999.5, 33475, 23, 12, F); t.lit(t.geom, -1.5, 19., 0xeceeee, 5, 0xe8e8e6); t = wing(s, 30990, 33481.5, 22, 11, F); t.box(t.geom, -1.5, 8., 0x8fa8a4, 0x4f7a78)
    p = wing(s, 31037, 33432.5, 1, 1, F); p.lathe(p.c, [(.28, -1.5), (.2, 21.)], 0, 0xe0b53a, 8, 14.); p.lathe(p.c, [(.5, 0), (.5, .9), (0, 1.4)], 21., GOLD, 8, 8.)


@of('w683687920', 127)
def foo_hai(s):
    F, w, timber = 127., 0xe6e3da, 0x4e463f; c = (34133., 33355.5)
    t = wing(s, *c, 27, 25, F); t.box(t.geom, -1.5, 3., 0x8b8f92, GRANITE); t.palace(0, 0, 23, 20, 9.6, BLACK, 0x5c6063, w, 2, 4., timber, tip=1.4, run=3.6, curl=1.5) ; steps(s, 34143.5, 33347.5, 11, F, 14, .42, 0xa3a5a4)
    for e in (-1, 1): q = wing(s, *c, 6.5, 6.5, F, dx=e * 11.5, dy=11.); q.box(q.geom, -1.5, 7.4, w); q.disc(0, 1, 5., 1.3, 0x5a5550, .15); q._ring(.6, .6, 6.5, 6.5, q.c, 7.4, 2.4, 1.3, BLACK, .8, 0x5c6063)
    t = wing(s, 34115, 33367.5, 24, 20, F); t.box(t.geom, -1.5, 13.5, w); [t.windows(t.geom, h, h + 2.1, 2.2, 1.4, 0x4a4f52, 'square', trim=timber) for h in (1, 4.6, 8.2)]; t.gable(0, 0, 24, 20, 13.5, 5., BLACK, w, 'y', 1.4)
    t = wing(s, 34104, 33376.5, 28, 18, F); t.box(t.geom, -1.5, 19., 0xd9dad6, 0xa9abaa); [t.windows(t.geom, h, h + 1.9, 2.2, 1.2, 0x4f585c, 'square') for h in (1, 4.6, 8.2, 11.8, 15.4)]; [t.box(t.square(0, v, 26, .5), 19., 21., 0xeeeeea) for v in np.linspace(-.9, .9, 7)]; t.box(t.square(.5, .3, 6, 5), 19., 22., 0xe6e6e2)


@of('w683687923', 127)
def foo_hai_pagoda(s): s.pagoda(0, 0, 5.4, 5, 4.1, BLACK, 0xe6e3da, 0x5c6063, 8, .93, 5.)


@of('w173243165', 36)
def punggol_joint(s):
    F, c, wall = 36., (37144.5, 41576.5), 0xe9dcc0; s.box(s.fit(.4), -1.5, 4.2, 0xe2d6bc, 0xb5604a); s.windows(s.fit(.4), .8, 3.2, 2.2, 1.6, 0x6a4038, 'square')
    for d, dy, h, dr in ((11., -10., 6.6, False), (13.5, 1.5, 8.6, True)): roofed(s, *c, 35, d, F, h, OTILE, wall, 3.8, 1.2, 0xe0a860, RED, dr, False, dy=dy)
    t = roofed(s, *c, 35, 5.5, F, 5.4, OTILE, wall, 2., .9, 0xe0a860, RED, False, False, dy=12.); [t.lathe(t.at(u, 1.1), [(.35, -1.5), (.35, 5.2)], 0, RED, 8, 10.) for u in np.linspace(-.95, .95, 8)]; [t.face(0, 1, u, .2, 3.9, 3.2, DARK, 'square', .1) for u in (-12, -8, 0, 8, 12)]


@of('w304104734', 128)
def al_mukminin(s):
    F, grey, dark = 128., 0xc6cbce, 0x3d4247; c = np.array([17773.3, 35710.3]); n = 12; R = 18.8; P = lambda a, r, h: (*(c + r * np.array([math.cos(a), math.sin(a)])), s.z + h)
    s.lathe(c, [(15.4, -1.5), (15.4, .6), (12.4, 7.6)], 0, dark, 24); s.solid.append(shapely.Point(c).buffer(15.2))
    for i in range(n):                                                             # a tent of folded plates: peaks between, valleys on the struts
        a, m, b = (2 * math.pi * (i + k) / n for k in (0, .5, 1)); top = P(0, 0, 14.4)
        s.add(grey, [(top, P(a, R, 5.8), P(m, R + .8, 10.6)), (top, P(m, R + .8, 10.6), P(b, R, 5.8))]); s.add(0xe4e6e6, [t for p, q in ((P(a, R, 5.5), P(m, R + .8, 10.3)), (P(m, R + .8, 10.3), P(b, R, 5.5))) for t in _beam(p, q, .8)]); s.add(0xe4e6e6, _beam(P(a, 15.2, -1.), P(a, R, 5.6), .7)); s.add(0xaeb4b7, _beam(top, P(m, R + .8, 10.65), .2), 10.)
    t = wing(s, 17792, 35686, 38, 15, F); t.box(t.geom, -1.5, 19.6, 0x9a9da0, 0x6b7073); t.box(t.square(0, 1, 38, .5), 4.2, 20.6, 0x8e9194); t.face(0, 1, 0, 5., 19.8, 36.4, 0x2f3744, 'square', .3)
    for i in range(16):                                                            # white star lattice over dark glass
        for j in range(6): u, h = -17.1 + 2.28 * i, 6.2 + 2.45 * j; q = lambda a, b: t.P(t.at(0, 1), u + a, .42, h + b); t.add(0xe6e8e8, _beam(q(-1.1, -1.2), q(1.1, 1.2), .16) + _beam(q(-1.1, 1.2), q(1.1, -1.2), .16) + _beam(q(-1.14, -1.2), q(1.14, -1.2), .14), 5.)
    p = wing(s, 17808, 35704, 1, 1, F); c = p.c; p.tower(0, 0, 1.9, [(33., .92)], 0xd6dada, ('spire', 3., 0x8e9194), 4, None, None)
    for k in range(11): [p.add(0x8a9094, [(p.P(c, u - .75, o, 2. + 2.9 * k), p.P(c, u + .75, o, 2. + 2.9 * k), p.P(c, u, o, 4.4 + 2.9 * k))], 8.) for u, o in ((0, 1.02), (0, -1.02))]
    c = np.array([17800.5, 35715.]); s.lathe(c, [(8.6, -1.5), (8.6, 3.4)], 0, 0x8f9a9e, 24); s.lathe(c, [(9.4, 0), (9.4, 13.2)], 3.4, 0xa9bcc0, 24); s.lathe(c, [(9.4, 0), (9.5, 1.6), (9.2, 1.6), (9.2, 0), (0, 0)], 16.6, 0xc6d2d4, 24); [s.lathe(c, [(9.5, 0), (9.5, .22)], h, 0xe4e8e8, 24, 8.) for h in (3.4, 6.7, 10., 13.3, 16.5)]; s.solid.append(shapely.Point(c).buffer(8.4))


@of('w194283783', 359)
def an_nur(s):
    sky, deep, w = 0x5fa3cf, 0x2f5f96, 0xe9eff2; g = s.fit(.3); s.box(g, -1.5, 14.4, w, 0x8497a6); [s.windows(g, h, h + 2., 2.2, 1.5, 0x41525e, 'arch') for h in (5.6, 9.2)]; s.windows(g, .8, 3.6, 2.6, 1.4, 0x41525e, 'square'); s.box(shapely.buffer(g, .35, join_style='mitre'), 13.4, 14.9, 0x7fb0cc, 0x8497a6)
    for x in (-1, 1): s.box(s.square(x * .83, .1, 2 * s.A * .15, 2 * s.D * .92), 3.8, 13.2, deep, 0x6f9a9c); s.windows(s.square(x * .83, .1, 2 * s.A * .15, 2 * s.D * .92), 4.4, 12.8, .5, .5, 0x4a7db0, 'square')
    t = wing(s, 21178, 46944.5, 6.4, 6.4, 359.); t.box(t.geom, -1.5, 49., sky)                                    # the 55 m minaret, blue with a white chequer fading out near its foot
    for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        for i in range(8):
            for j in range(22):
                if (i + j) % 2 and (j < 11 or (i * 7 + j * 5) % 11 > j - 11): q = (lambda u, h: t.P(t.c, u, b * 3.27, h)) if b else (lambda u, h: t.P(t.c, a * 3.27, u, h)); u, h = -3.2 + .8 * i, .4 + .95 * j; t.add(w, _quad(q(u, h), q(u + .8, h), q(u + .8, h + .95), q(u, h + .95)), 6.)
        if b: t.face(0, b, 0, 36., 45., .9, deep, 'square', .1, back=b < 0)
    t.lathe(t.c, [(3.7 * r, 6.4 * q) for r, q in ONION], 49., 0x3f8fc4, 20); t.crescent(t.c, 56., 2.4, 0x2f5f96); t = wing(s, 21138.5, 46940.5, 10, 10, 359.); t.box(t.geom, -1.5, 15.2, 0x7fb4d4); t.lathe(t.c, [(5.4 * r, 6.6 * q) for r, q in ONION], 15.2, 0x8cc4e4, 20); t.crescent(t.c, 22.4, 1.6, w)


# --- the rest of Kong Meng San Phor Kark See Monastery, beside its two great halls
@of('w543576765', 181)
def ten_thousand_buddhas(s):
    c, w = np.array([28309., 38056.]), 0xe6dcd2; t = wing(s, *c, 30, 28, 181.); t.box(t.geom, -1.5, 19., w, 0xb9b5ac); [t.windows(t.geom, h, h + 2.2, 1.5, 1.5, 0x55504c, 'square') for h in (1.2, 4.8, 8.4)]; t.windows(t.geom, 12.2, 17.6, 1.1, 1.7, 0x55504c, 'arch'); base = wing(s, *c, 35, 33, 181.); base.box(base.geom, -1.5, 4., 0xd9d0c4)
    for x in (-1, 1):
        for y in (-1, 1): b = t.square(x * .82, y * .82, 6.6); t.box(b, -1.5, 21.6, w); t.windows(b, 14.6, 20.2, 1., .9, 0x55504c, 'arch'); t.box(shapely.buffer(b, .4, join_style='mitre'), 21.2, 21.9, GOLD); t.lathe(t.at(x * .82, y * .82), [(2.7, 0), (2.2, .5), (2., 2.6), (1.4, 3.6), (.8, 4.2), (.7, 6.), (.3, 8.), (.1, 10.), (0, 10.)], 21.9, GOLD, 12)
    t.lathe(c, [(9., 0), (9., 1.2), (8., 1.6), (7.6, 4.), (6.8, 10.), (5.8, 12.8), (4.2, 13.8), (2.9, 14.2)], 19., GOLD, 24)
    for k in range(8): r = 2.9 - .22 * k; t.lathe(c, [(r - .5, 0), (r, .3), (r, .9), (r - .5, 1.2)], 33.2 + 1.2 * k, GOLD, 16)
    t.lathe(c, [(1.1, 0), (.7, 1.4), (.9, 2.4), (.4, 5.), (0, 8.6)], 42.8, GOLD, 12)


@of('w117041964', 193)
def hall_of_precepts(s):
    c = s.c; w = 0xe9e6de; s.lathe(c, [(15.5, -1.5), (15.5, .9), (0, .9)], 0, 0xa8604a, 8); s.lathe(c, [(10.6, 0), (10.6, 8.2)], .9, w, 8); s.solid.append(shapely.Point(c).buffer(10.4))
    for i in range(8): a = (i + .5) * math.pi / 4; d = np.array([math.cos(a), math.sin(a)]); q = np.array([-d[1], d[0]]); m = c + d * (10.6 * math.cos(math.pi / 8) + .1); [s.add(col, _quad(*[(*(m + d * o + q * u), s.z + h) for u, h in ((-ww, h0), (ww, h0), (ww, h1), (-ww, h1))]), 6.) for col, ww, h0, h1, o in ((RED, 1.9, 1., 4.6, 0), (0x4a4f52, 1.8, 5.2, 6.4, 0), (0x5f8f8c, 3.4, 7.4, 8.4, 0))]
    for r, r1, z, up in ((10.6, 6.8, 9.1, 3.), (6.8, .8, 14., 3.4)):
        s.lathe(c, [(r + 3., z - .8), (r + 3.05, z - .5), (r + .8, z + .4), (r1 + 1, z + up - .8), (r1, z + up)], 0, 0xc98a3c, 8); s.lathe(c, [(0, z - .85), (r + 3., z - .85)], 0, RED, 8)
        for i in range(8): a = i * math.pi / 4; d = np.array([math.cos(a), math.sin(a)]); s.add(0x7fa89a, _beam((*(c + d * (r1 + .6)), s.z + z + up - .4), (*(c + d * (r + 2.9)), s.z + z - .3), .4) + _beam((*(c + d * (r + 2.6)), s.z + z - .3), (*(c + d * (r + 4.2)), s.z + z + 1.1), .4), 10.)
    s.lathe(c, [(6.8, 0), (6.8, 2.2)], 12., RED, 8); s.lathe(c, [(.9, 0), (1.1, .8), (.7, 1.6), (.4, 2.), (0, 2.6)], 17.2, GOLD, 10)


def storeys(s, x, y, w, d, front, n, tile=OTILE, wall=0xe4e1da):
    """A monastery block: open white galleries on every floor, a skirt of tiles half way up and a tiled roof with dragons."""
    t = wing(s, x, y, w, d, front); g = shapely.buffer(t.geom, -1.6, join_style='mitre'); s.box(g, -1.5, n * 3.8, 0xb8aea2)
    for k in range(n): h = 3.8 * k; t.windows(g, h + .5, h + 2.9, 2.2, 2.2, RED if k % 2 else 0x5a4e48, 'square'); t.box(t.geom, h - (1.5 if not k else .1), h + .25, wall); t.windows(t.geom, h + .3, h + 1.2, 3.4, .2, wall, 'square', skip=2.)
    for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1)):
        m = max(int((w if b else d) // 4.4), 2)
        for i in range(m + 1): u = -1 + 2 * i / m; t.box(t.square(a or u * .985, b or u * .985, .55, .55), -1.5, n * 3.8, wall, fine=14.)
    t._ring(w - 2, d - 2, w, d, t.c, (n - 1) * 3.8 - .4, .8, 1.3, tile, .5, RIDGE); t._ring(w * .8, d * .55, w, d, t.c, n * 3.8, 2., 2., tile, 1., RIDGE); t.box(t.square(0, 0, w * .8, d * .55), n * 3.8, n * 3.8 + 2.2, RED); t.swallow(0, 0, w * .8, d * .55, n * 3.8 + 2., 2.8, tile, RIDGE, RED, 1.3, True, over=.6)


@of('w543576766', 183)
def kms_west_hall(s): storeys(s, 28248.5, 38108.8, 26, 21, 273., 3)
@of('w543576767', 183)
def kms_long_hall(s): storeys(s, 28286, 38117.5, 41, 18, 183., 3)
@of('w543576764', 108)
def kms_side_hall(s): storeys(s, 28319.5, 38160, 31, 17, 108., 2)


@of('w451924525', 197)
def kms_dormitory(s): t = wing(s, 28364, 38062, 33, 44, 197.); t.lit(t.geom, -1.5, 15., 0xb6b2aa, 4, 0x7d7a74); t.lit(t.square(0, 0, 23, 30), 14.6, 22.4, 0xdcdad4, 2, 0xb0b0ac); t.box(t.square(0, 0, 13, 17), 22., 24.4, 0xe6e6e2)


@of('w117041961', 90)
def bright_hill_columbarium(s): c = np.array([28321., 38014.5]); t = wing(s, *c, 2, 2, 90.); t.lathe(c, [(18., -1.5), (18., 1.6), (17., 1.6), (17., .4), (0, .4)], 0, 0xb39a88, 24); t.pagoda(0, 0, 12.6, 5, 3.4, 0xb5503c, 0xe8d8c4, 0xd9a070, 10, .8, 5.)


@of('w543576763', 141)
def bright_hill_crematorium(s):
    t = wing(s, 28240, 38014.5, 28, 17, 141.); t.box(shapely.buffer(t.geom, -1.4), -1.5, 7.5, 0xe4ddd0); t.windows(shapely.buffer(t.geom, -1.4), 1., 5.6, 2.4, 1.6, 0x6a5a50, 'square'); t._ring(16, 6, 28, 17, t.c, 7.5, 3.4, .6, 0xc8683a, .8, 0xe0a070); t.swallow(0, 0, 16, 6, 10.4, 2.2, 0xc8683a, 0xe0a070, 0xe4ddd0, .9, False, over=.4)


@of('auto:Esri Community Maps@28276,37954', 141)
def bright_hill_halls(s):
    for dy in (-10.5, 10.5): t = wing(s, 28284.5, 37959.5, 21, 50, 138., dx=dy); t.box(shapely.buffer(t.geom, -.8), -1.5, 8.4, 0xe4ddd0); t.windows(shapely.buffer(t.geom, -.8), 1., 5.6, 2.6, 1.8, 0x6a5a50, 'square'); t.gable(0, 0, 21, 50, 8.4, 4.4, 0xcf7c38, 0xe4ddd0, 'y', .3, 0xe6ddcc)


# --- temples that had a generic shape until good photos turned up
@of('w121883246', 30)
def poh_ern_shih(s):
    """Six floors of white balconies stepping up a slope, with a pagoda-like stair tower and brown tiled roofs."""
    F, w, tile, ridge = 30., 0xe9e7e2, 0x9a5a3c, 0xb98a6a; b = s.fit(3.); s.box(b, -1.5, 11., w, 0xd8b896); [s.windows(b, h, h + 1.7, 2.2, 1.8, 0x564c46, 'arch') for h in (1.2, 4.8, 8.2)]; s.parapet(b, 11., w, 1.)
    t = wing(s, 23004.5, 29037, 25, 25, F); t.box(t.geom, 10., 19.6, w); [t.windows(t.geom, h, h + 1.8, 2.2, 1.6, 0x564c46, 'arch') for h in (12, 15.6)]; t._ring(21, 21, 25, 25, t.c, 14.6, 1.1, 1.6, tile, .8, ridge); t._ring(.8, .8, 25, 25, t.c, 19.6, 8., 2., tile, 1.2, ridge); t.lathe(t.c, [(.8, 0), (.5, 1.2), (.7, 1.8), (0, 3.4)], 27.4, GOLD, 8)
    t = wing(s, 22979, 29032, 13, 25, F); t.box(t.geom, 10., 18.4, w, 0xd8b896); t.windows(t.geom, 12, 13.8, 2., 1.6, 0x564c46, 'arch'); t.windows(t.geom, 15.4, 17.2, 2., 1.6, 0x564c46, 'arch'); t.box(t.square(0, 0, 9, 17), 18.4, 18.9, 0x2f3b4c)
    t = wing(s, 22992, 29021.5, 13, 12, F); t.box(t.geom, 10., 14.6, w, 0xd8b896); t.lathe(t.c, [(4.8, 0), (4.8, 1.8), (4.4, 3.2), (2.6, 5.4), (.8, 7.4), (.5, 9.4), (0, 11.)], 14.6, 0x6a6470, 16); t.lathe(t.c, [(5., 0), (5., .5), (0, .5)], 14.6, GOLD, 16)
    t = wing(s, 22993.5, 29050, 9, 9, F); q = 11.                                  # the stair tower, one eave to a floor
    for k in range(4): d = 8.6 - .3 * k; g = t.square(0, 0, d); t.box(g, -1.5 if not k else q, q + 3.4, w); t.windows(g, q + .9, q + 2.6, 2., 1.2, 0x564c46, 'arch'); t._ring(d - .8, d - .8, d, d, t.c, q + 3., .8, 1.7, tile, 1., ridge); q += 3.6
    t._ring(.5, .5, 8., 8., t.c, q, 3., 1.8, tile, 1.2, ridge)
    for x, y, ww, d in ((22968.5, 29026, 18, 11), (22992, 29009.5, 14, 10)): t = wing(s, x, y, ww, d, F + 180); t.box(t.geom, 9., 14.4, w); t.windows(t.geom, 11.6, 13.4, 2., 1.6, 0x564c46, 'arch'); t.swallow(0, 0, ww, d, 14.4, 3., tile, ridge, w, 1.1, False, over=1.4)


@of('w487949890', 180.)
def tampines_chinese(s):
    F, pink, white = 180., 0xd9a094, 0xe9e5dc; t = wing(s, 40941.5, 37543.5, 34, 21, F); t.palace(0, 0, 31, 18, 5.6, OTILE, 0x6f9a86, white, 2, 2.8, RED, tip=1.8, run=2.2, dragons=True)
    s.box(s.square(0, 0, 60, 19), -1.5, 5.2, white, 0x5a6064)
    for e in (-1, 1):
        t = wing(s, 40941.5 + e * 26.5, 37543.5, 8, 22, F); t.box(t.geom, -1.5, 8., pink); t.windows(t.geom, 5.4, 7.2, 1.8, 3., 0x4a4f52, 'square'); t._ring(.6, 13, 8, 22, t.c, 8., 2.8, 1.4, OTILE, .9, 0xe0b070)
        t.disc(0, 1, 1.9, 1.7, 0x2f3230, .15)                                      # moon gates in white carved walls
        q = wing(s, 40941.5 + e * 15, 37527.5, 2, 2, F); q.pagoda(0, 0, 2.3, 3, 1.7, OTILE, 0xb9574a, 0xe0b070, 6, .84, 1.4)
    t = wing(s, 40941.5, 37521.5, 52, 13, F); n = 26                               # the striped awning over the forecourt
    for i in range(n):
        A = [t.P(t.at(0, v), -26 + 2. * (i + u), 0, 7.6 + 1.6 * math.cos((abs(v)) * 1.3)) for v in np.linspace(-1, 1, 7) for u in (0, 1)]; [t.add(0xd98a80 if i % 2 else 0xf2efea, [tri for tri in _quad(A[2 * k], A[2 * k + 1], A[2 * k + 3], A[2 * k + 2])] + [tri[::-1] for tri in _quad(A[2 * k], A[2 * k + 1], A[2 * k + 3], A[2 * k + 2])]) for k in range(6)]
    for u in np.linspace(-.98, .98, 6): [t.lathe(t.at(u, v), [(.16, -1.5), (.16, 8.)], 0, 0xd8d8d4, 6, 8.) for v in (-1, 1)]
    gateway(s, 40941.5, 37510.5, F, OTILE, RED, 15., 7., RED)


@of('w468925986', 149)
def holy_tree(s):
    F = 149.; g = s.fit(1.5); s.box(g, -1.5, 1.4, 0xe2dccb, 0xb9a99a); inner = s.fit(7.); s.box(inner, 1.4, 6.2, 0xe2dccb, 0xc9c3b6); s.windows(inner, 2.2, 4.8, 2.4, 2., 0x6a5a50, 'arch'); s.figures(inner, 6.2)
    t = wing(s, 27835.2, 47037.8, 1, 1, F); t.gopuram(0, 0, 9., 6.4, 7., 21., 6, 0x7f95a0, (0xe9e6e0, 0xd9a98c, 0xe6dfd2, 0xc98f7a, 0xeeece6, 0x9fb4bc)); steps(s, 27837, 47034.8, 8, F, 8, .35, 0x8a7f7c)
    for x, y in ((27824.8, 47041.4), (27843., 47050.6)): t = wing(s, x, y, 12, 14, F); [t.box(t.square(a, b, .6), -1.5, 6.4, 0xd9cbb0) for a in (-.9, .9) for b in (-.9, .9)]; t._ring(.6, .6, 12, 14, t.c, 6.4, 4., .8, 0x6f4038, .1, 0x8a5a4c)
    for x, y, w, h in ((27823.4, 47053.6, 6., 13.), (27833., 47057., 4.4, 11.)): t = wing(s, x, y, 1, 1, F); t.vimana(0, 0, w, 6.2, h, WHITEST)


@of('w172748765', 118.)
def thendayuthapani(s):
    F = 118.; w = 0xe6cfc0; g = s.fit(.3); s.box(g, -1.5, 7.4, w, 0xb9ae9c); s.box(shapely.buffer(g, .4, join_style='mitre'), 6.7, 7.4, 0xe6dccb, 0xb9ae9c); s.windows(g, 1.4, 4.4, 1.8, 3.4, 0x6a5a50, 'arch')
    x0, y0, x1, y1 = g.bounds; a = math.radians(F); f = np.array([math.sin(a), math.cos(a)]); r = np.array([-f[1], f[0]])       # white beams over the prayer hall roof
    for u, v in ((f, r), (r, f)):
        for k in np.arange(-36, 37, 4.6):
            q = shapely.intersection(shapely.LineString([s.c + v * k - u * 60, s.c + v * k + u * 60]), g)
            for l in shapely.get_parts(q):
                if l.geom_type == 'LineString' and l.length > 2: m = shapely.get_coordinates(l); s.add(0xe9e4d8, _beam((*m[0], s.z + 7.6), (*m[-1], s.z + 7.6), .5), 8.)
    t = wing(s, 29101.6, 30742.4, 1, 1, F, dy=7.); t.gopuram(0, 0, 10., 6.6, 7., 23., 5, 0x9aa9b4, PASTEL)
    for x, y, ww, h in ((29071.5, 30748, 5.6, 14.), (29082.7, 30754, 5., 13.)): t = wing(s, x, y, 1, 1, F); t.vimana(0, 0, ww, 7.4, h, WHITEST)
