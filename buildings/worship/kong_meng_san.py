"""Kong Meng San Phor Kark See Monastery."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam, _quad
from ..kit.site import GOLD
from ..kit.temples import wing

RED = 0xa8433a
OTILE = 0xc8743a
RIDGE = 0x8fa88c


@place_of_worship('w117041960', 194, 16.)
def kong_meng_san(s): s.box(s.fit(.5), -1, 5., 0xd9c8a4, 0xb9ab90); s.windows(s.fit(.5), .6, 4.2, 2.2, 1.6, 0x9e3b30, 'square'); s.palace(-.1, .3, 2 * s.A * .72, 2 * s.D * .34, 8., 0xc27a45, 0xd9a860, 0xd9c8a4, 2, 3., tip=1.8, dragons=True, run=2.8)


@place_of_worship('w543576765', 181)
def ten_thousand_buddhas(s):
    c, w = np.array([28309., 38056.]), 0xe6dcd2; t = wing(s, *c, 30, 28, 181.); t.box(t.geom, -1.5, 19., w, 0xb9b5ac); [t.windows(t.geom, h, h + 2.2, 1.5, 1.5, 0x55504c, 'square') for h in (1.2, 4.8, 8.4)]; t.windows(t.geom, 12.2, 17.6, 1.1, 1.7, 0x55504c, 'arch'); base = wing(s, *c, 35, 33, 181.); base.box(base.geom, -1.5, 4., 0xd9d0c4)
    for x in (-1, 1):
        for y in (-1, 1): b = t.square(x * .82, y * .82, 6.6); t.box(b, -1.5, 21.6, w); t.windows(b, 14.6, 20.2, 1., .9, 0x55504c, 'arch'); t.box(shapely.buffer(b, .4, join_style='mitre'), 21.2, 21.9, GOLD); t.lathe(t.at(x * .82, y * .82), [(2.7, 0), (2.2, .5), (2., 2.6), (1.4, 3.6), (.8, 4.2), (.7, 6.), (.3, 8.), (.1, 10.), (0, 10.)], 21.9, GOLD, 12)
    t.lathe(c, [(9., 0), (9., 1.2), (8., 1.6), (7.6, 4.), (6.8, 10.), (5.8, 12.8), (4.2, 13.8), (2.9, 14.2)], 19., GOLD, 24)
    for k in range(8): r = 2.9 - .22 * k; t.lathe(c, [(r - .5, 0), (r, .3), (r, .9), (r - .5, 1.2)], 33.2 + 1.2 * k, GOLD, 16)
    t.lathe(c, [(1.1, 0), (.7, 1.4), (.9, 2.4), (.4, 5.), (0, 8.6)], 42.8, GOLD, 12)


@place_of_worship('w117041964', 193)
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


@place_of_worship('w543576766', 183)
def kms_west_hall(s): storeys(s, 28248.5, 38108.8, 26, 21, 273., 3)


@place_of_worship('w543576767', 183)
def kms_long_hall(s): storeys(s, 28286, 38117.5, 41, 18, 183., 3)


@place_of_worship('w543576764', 108)
def kms_side_hall(s): storeys(s, 28319.5, 38160, 31, 17, 108., 2)


@place_of_worship('w451924525', 197)
def kms_dormitory(s): t = wing(s, 28364, 38062, 33, 44, 197.); t.lit(t.geom, -1.5, 15., 0xb6b2aa, 4, 0x7d7a74); t.lit(t.square(0, 0, 23, 30), 14.6, 22.4, 0xdcdad4, 2, 0xb0b0ac); t.box(t.square(0, 0, 13, 17), 22., 24.4, 0xe6e6e2)


@place_of_worship('w117041961', 90)
def bright_hill_columbarium(s): c = np.array([28321., 38014.5]); t = wing(s, *c, 2, 2, 90.); t.lathe(c, [(18., -1.5), (18., 1.6), (17., 1.6), (17., .4), (0, .4)], 0, 0xb39a88, 24); t.pagoda(0, 0, 12.6, 5, 3.4, 0xb5503c, 0xe8d8c4, 0xd9a070, 10, .8, 5.)


@place_of_worship('w543576763', 141)
def bright_hill_crematorium(s):
    t = wing(s, 28240, 38014.5, 28, 17, 141.); t.box(shapely.buffer(t.geom, -1.4), -1.5, 7.5, 0xe4ddd0); t.windows(shapely.buffer(t.geom, -1.4), 1., 5.6, 2.4, 1.6, 0x6a5a50, 'square'); t._ring(16, 6, 28, 17, t.c, 7.5, 3.4, .6, 0xc8683a, .8, 0xe0a070); t.swallow(0, 0, 16, 6, 10.4, 2.2, 0xc8683a, 0xe0a070, 0xe4ddd0, .9, False, over=.4)


@place_of_worship('auto:Esri Community Maps@28276,37954', 141)
def bright_hill_halls(s):
    for dy in (-10.5, 10.5): t = wing(s, 28284.5, 37959.5, 21, 50, 138., dx=dy); t.box(shapely.buffer(t.geom, -.8), -1.5, 8.4, 0xe4ddd0); t.windows(shapely.buffer(t.geom, -.8), 1., 5.6, 2.6, 1.8, 0x6a5a50, 'square'); t.gable(0, 0, 21, 50, 8.4, 4.4, 0xcf7c38, 0xe4ddd0, 'y', .3, 0xe6ddcc)
