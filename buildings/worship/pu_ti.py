"""Pu Ti Buddhist Temple."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.temples import gateway, roofed, wing

RIDGE = 0x8fa88c
RED = 0xa8433a


@place_of_worship('w302888313', 119)
def pu_ti(s):
    F, ochre, tile = 119., 0xd9a552, 0x56704a
    t = wing(s, 35036, 40278, 31, 30, F); t.palace(0, 0, 28, 27, 9., tile, RIDGE, ochre, 2, 3., RED, tip=1.4, run=2.4, dragons=True)
    roofed(s, 35045, 40268.5, 27, 12, F, 6.4, tile, ochre, 3.2, 1.2, dragons=True, dy=2.); roofed(s, 35041.4, 40295, 14, 27, F, 6.4, tile, ochre, 2.8, .9); roofed(s, 35023, 40258.5, 14, 24, F, 6.4, tile, ochre, 2.8, .9)
    for x, y, r in ((35019, 40309, 9.6), (34999.6, 40271.5, 9.2)): t = wing(s, x, y, 2, 2, F); t.pagoda(0, 0, r, 2, 5., tile, ochre, RIDGE, 8, .62, 2.6)
    t = wing(s, 35003, 40294, 28, 30, F); t.box(t.geom, -1.5, 25., 0xf0eee8, 0xc9c8c2); [t.windows(t.geom, h, h + 1.7, 2.2, 1.6, 0x5d666a, 'square') for h in np.arange(1.6, 24, 3.5)]; t.box(shapely.buffer(t.geom, .35, join_style='mitre'), 24.4, 25.8, 0xdedbd2); t.skirt(27, 29, t.c, 25.2, 1.4, 1.8, tile, .7, RIDGE)      # the columbarium
    q = wing(s, 35005.7, 40292, 2, 2, F); q.lathe(q.c, [(4., 0), (4., 2.8), (5.6, 2.8), (3., 4.4), (3., 6.6), (4.4, 6.6), (.5, 9.), (.3, 11.), (0, 12.)], 25.2, tile, 8)
    gateway(s, 35064, 40256, F, tile, RED, 17., 7.6, 0xcaa03c, ochre)
