"""Burmese Buddhist Temple."""
from ..catalogue import place_of_worship
from ..kit.site import DARK, GOLD


@place_of_worship('w271791505', 346, 22.)
def burmese(s):
    g = s.fit(.4); s.box(g, -1, 8.5, 0xf0eee6); s.windows(g, 1.2, 6.8, 1.5, 2.2, 0x8f7a4c, 'arch', trim=GOLD); s.hip(g, 8.5, 2.6, 0xe4e0d2, .8, .4)
    for x, w, h in ((0, 11, 9.5), (-.6, 7.5, 8.6), (.6, 7.5, 8.6)):
        for k in range(3): s.front_gable(x, 1, w - k * w * .24, h + k * 1.9, 3.4, GOLD if k else 0xe9e2cc, .8, dy=.2 - k * .7)
        s.face(x, 1, 0, 0, 6., w * .36, DARK, 'arch', .7)
    s.lathe(s.at(0, -.1), [(4.4, 0), (4.4, 1.), (3.6, 1.2), (3., 3.4), (1.6, 5.2), (.8, 6.6), (.5, 9.), (0, 11.4)], 10., GOLD, 12)
