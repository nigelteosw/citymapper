"""The Singapore Buddhist Lodge."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.site import GOLD
from ..kit.temples import gateway, wing

GRANITE = 0xb9b8b2


@place_of_worship('w172748981', 210)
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
