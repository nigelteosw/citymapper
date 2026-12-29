"""Northpoint City."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import bush, clean, grow, hanging, word
from ..kit.shapes import _beam, _quad, _solid


@mall('w707600485', 270., 23., floors=0, year=1992)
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
