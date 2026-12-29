"""Kwan Im Thong Hood Cho Temple."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import GOLD


@place_of_worship('w48045896', 129, 17.)
def kwan_im_thong(s):
    g, c, r = 0x4d8068, 0xe9dcbb, 0xb0453a; b = s.fit(.6); s.box(b, -1, 9., c, 0xc6bca6); s.windows(b, 5.6, 8., 1.6, 1.4, r, 'square'); s.face(0, 1, 0, 0, 5., 2 * s.A * .8, r, out=-.4)
    for i in range(7): s.add(r, _beam(s.P(s.at(0, 1), (i - 3) * 2 * s.A * .14, .4, -1), s.P(s.at(0, 1), (i - 3) * 2 * s.A * .14, .4, 5.2), .6), 8.)
    s.skirt(2 * s.A - 2, 2 * s.D - 2, s.at(0, 0), 4.9, 1.2, 2., g, .6, GOLD); s.palace(0, -.05, 2 * s.A * .84, 2 * s.D * .72, 10.2, g, GOLD, c, 2, 2.4, r, tip=.8, run=1.8)
