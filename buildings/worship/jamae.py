"""Masjid Jamae (Chulia)."""
from ..catalogue import place_of_worship
from ..kit.site import DARK, ONION


@place_of_worship('w508994096', 103., 21.)
def jamae(s):
    """1835: two square gate minarets of seven stages, joined by a tiny palace front."""
    c, w = 0x9db59a, 0xe6e8da; g = s.fit(.3); s.box(g, -1, 5.6, w, 0xc6c2b0); s.windows(g, 1, 4.6, 1.8, 2., 0x5f7a68, 'arch'); s.hip(s.square(0, -.2, 2 * s.A * .44, 2 * s.D * .5), 5.6, 3.4, 0xa9563f, .8, .5); y = .92; o = 5.4
    for e in (-1, 1):
        h = -1; p = s.at(0, y, e * o)
        for k in range(7): W = 5. - .34 * k; H = 3.6 if k == 0 else 2.5 - .06 * k; b = s.square(0, y, W, None, e * o); s.box(b, h, h + H, c); s.windows(b, h + H * .3 + (k == 0), h + H * .72, .7, 1.4, 0x4c5f52, 'arch', skip=2.); s.box(s.square(0, y, W + .6, None, e * o), h + H - .35, h + H, w); h += H
        s.lathe(p, [(x * 1.5, z * 2.4) for x, z in ONION], h, c, 10)
    s.box(s.square(0, y, 2 * o - 4.4, 3.), -1, 7.4, c); s.face(0, y, 0, 0, 4., 2.4, DARK, 'arch', .1, dy=1.5); s.front_gable(0, y, 6., 7.4, 4., w, .8, [(1, 0), (.8, .5), (.4, .7), (0, 1)]); [s.face(0, y, u, 5., 7., .8, 0x4c5f52, 'arch', .1, dy=1.5) for u in (-1.6, 0, 1.6)]
