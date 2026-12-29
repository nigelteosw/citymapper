"""Kum Yan Methodist Church."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam, _quad


@place_of_worship('w164182084', 310, 30.)
def kum_yan(s):
    b = 0x857268; g = s.fit(.3); s.lit(g, -1, 13.5, 0xb9bbb6, 4); s.box(s.square(.1, .82, 2 * s.A * .82, 2 * s.D * .22), 0, 14.5, 0x6d8a88); s.box(s.square(.62, .55, 2 * s.A * .3, 2 * s.D * .5), 4, 15.5, b)
    for i in range(6): s.add(0xc9ccc9, _beam(s.P(s.at(.1, 1), (i - 2.5) * 2 * s.A * .16, .4, 0), s.P(s.at(.1, 1), (i - 2.5) * 2 * s.A * .16, .4, 14.6), .35), 10.)
    s.box(s.square(-.55, .5, 5.4), -1, 27, b); k = s.at(-.55, .5); q = [[s.P(k, u * w, v * w, h) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, h in ((2.4, 27), (4.2, 29.4))]; s.add(0x5d8580, [t for i in range(4) for t in _quad(q[0][i], q[0][(i + 1) % 4], q[1][(i + 1) % 4], q[1][i])]); s.box(s.square(-.55, .5, 8.6), 29.3, 29.8, b)
