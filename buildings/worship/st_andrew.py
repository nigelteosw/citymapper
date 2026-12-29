"""Saint Andrew's Cathedral."""
import math
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w155980025', 208, 63.1)
def st_andrew(s):
    """1861, Gothic Revival. The tower and spire rise 63.1 m."""
    g = s.fit(.3); r = 0x4a4440; s.box(g, -1, 9.5, WHITE); s.windows(g, 1.6, 8., 1.6, 2.6, 0x59646c, 'lancet'); s.hip(g, 9.5, 1.4, 0x8f8c84, .2, .3); s.pinnacles(g, 9.5, 4., WHITE, 6., 1.1); D = 2 * s.D
    for y, d, w in ((0, D - 3, 15.),): s.box(s.square(0, y, w, d), 0, 17.5, WHITE); s.windows(s.square(0, y, w, d), 11.2, 16.6, 1.5, 2.6, 0x59646c, 'lancet'); s.gable(0, y, w, d, 17.5, 7.4, r, WHITE, verge=WHITE); s.pinnacles(s.square(0, y, w, d), 17.5, 4.5, WHITE, 6., 1.1)
    s.box(s.square(0, -.1, 2 * s.A - 1.5, 12), 0, 14.5, WHITE); s.gable(0, -.1, 12, 2 * s.A - 1.5, 14.5, 6.4, r, WHITE, 'x', verge=WHITE); s.windows(s.square(0, -.1, 2 * s.A - 1.5, 12), 3, 13, 1.6, 2.4, 0x59646c, 'lancet')
    s.tower(0, .9, 11., [(15, 1.), (25.5, .94), (34., .88)], WHITE, None, 4, WHITE, 'lancet'); s.face(0, .9, 0, 0, 9., 4.4, DARK, 'lancet', 5.7)
    for a in (-1, 1):
        for b in (-1, 1): s.lathe(s.at(0, .9, a * 4.6, b * 4.6), [(1., 0), (1., 7.), (1.4, 7.2), (0, 14.5)], 28.5, WHITE, 8, 20.)
    s.top(s.at(0, .9), 34., 9., 'octspire', 28., WHITE, 'cross')
    for i in range(4): a = i * math.pi / 2; q = s.at(0, .9) + (s.f * math.cos(a) + s.r * math.sin(a)) * 3.4; s.lathe(q, [(1.1, 0), (1.1, 3.6), (0, 7.)], 34.5, WHITE, 4, 20.)
    for x in (-.24, .24): s.tower(x, -.94, 3., [(20, 1.)], WHITE, ('spire', 8., WHITE), 4, WHITE, 'lancet')
