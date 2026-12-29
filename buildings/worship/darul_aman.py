"""Masjid Darul Aman."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import DARK


@place_of_worship('w170417140', 111, 24.)
def darul_aman(s):
    r = 0xa54a3d; g = s.fit(1.5); s.box(g, -1, 4.4, 0xe6dcc6); s.windows(g, .6, 3.8, 2., 1., DARK, 'arch'); s.hip(g, 4.4, 8., r, 1.8, .55); s.gable(0, -.1, 5, 8, 11.5, 2.4, r, 0x6d3a32); k = s.at(-.62, .84); s.tower(-.62, .84, 4., [(14.5, 1.)], 0xb9a184, None, 4, None, None)
    for h in range(0, 14, 4): [s.add(0x8d7658, _beam((*(k + (s.r * a + s.f * b) * 2.1), s.z + h), (*(k + (s.r * c + s.f * d) * 2.1), s.z + h + 4), .3), 8.) for a, b, c, d in ((-1, 1, 1, 1), (1, 1, 1, -1), (1, -1, -1, -1), (-1, -1, -1, 1), (1, 1, -1, 1), (1, -1, 1, 1))]
    s.box(s.square(-.62, .84, 6.), 14, 15.6, 0xe6dcc6); s.skirt(3., 3., k, 17.2, 1.2, 2., r, .2); s.box(s.square(-.62, .84, 3.), 15, 20.6, 0x7a5148); s.skirt(1.4, 1.4, k, 20., 1.4, 2.2, r, .2); s.lathe(k, [(1.4, 0), (0, 2.)], 21.2, r, 4); s.crescent(k, 23, 1.8)
