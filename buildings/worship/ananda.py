"""Wat Ananda Metyarama Thai Buddhist Temple."""
from ..catalogue import place_of_worship
from ..kit.site import GOLD, WHITE


@place_of_worship('w172091223', 58, 22.)
def ananda(s):
    """Red tiered Thai roofs with gold edges beside a white modern block."""
    s.lit(s.fit(.5), -1, 11, 0xf1f0ec, 3); w, d = 15., 24.; y, x = .3, .25; s.box(s.square(x, y, w - 2, d), 10, 13.5, WHITE)
    for k in range(3): s.gable(x, y, w - k * 3.4, d - k * 4.5, 12.6 + k * 2.1, 5.2 - k * .4, 0xa8432f, GOLD, over=.6, verge=GOLD)
    for e in (-1, 1): c = s.at(x, y, 0, e * d / 2); s.lathe(c, [(.3, 0), (.18, 1.), (0, 2.8)], 17.6, GOLD, 6)
    s.windows(s.square(x, y, w - 2, d), 10.6, 13, 1.2, 1.6, 0x8a6a34, 'lancet')
