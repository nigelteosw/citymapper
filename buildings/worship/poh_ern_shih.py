"""Kew Hua San Poh Ern Shih."""
from ..catalogue import place_of_worship
from ..kit.site import GOLD
from ..kit.temples import wing


@place_of_worship('w121883246', 30)
def poh_ern_shih(s):
    """Six floors of white balconies stepping up a slope, with a pagoda-like stair tower and brown tiled roofs."""
    F, w, tile, ridge = 30., 0xe9e7e2, 0x9a5a3c, 0xb98a6a; b = s.fit(3.); s.box(b, -1.5, 11., w, 0xd8b896); [s.windows(b, h, h + 1.7, 2.2, 1.8, 0x564c46, 'arch') for h in (1.2, 4.8, 8.2)]; s.parapet(b, 11., w, 1.)
    t = wing(s, 23004.5, 29037, 25, 25, F); t.box(t.geom, 10., 19.6, w); [t.windows(t.geom, h, h + 1.8, 2.2, 1.6, 0x564c46, 'arch') for h in (12, 15.6)]; t._ring(21, 21, 25, 25, t.c, 14.6, 1.1, 1.6, tile, .8, ridge); t._ring(.8, .8, 25, 25, t.c, 19.6, 8., 2., tile, 1.2, ridge); t.lathe(t.c, [(.8, 0), (.5, 1.2), (.7, 1.8), (0, 3.4)], 27.4, GOLD, 8)
    t = wing(s, 22979, 29032, 13, 25, F); t.box(t.geom, 10., 18.4, w, 0xd8b896); t.windows(t.geom, 12, 13.8, 2., 1.6, 0x564c46, 'arch'); t.windows(t.geom, 15.4, 17.2, 2., 1.6, 0x564c46, 'arch'); t.box(t.square(0, 0, 9, 17), 18.4, 18.9, 0x2f3b4c)
    t = wing(s, 22992, 29021.5, 13, 12, F); t.box(t.geom, 10., 14.6, w, 0xd8b896); t.lathe(t.c, [(4.8, 0), (4.8, 1.8), (4.4, 3.2), (2.6, 5.4), (.8, 7.4), (.5, 9.4), (0, 11.)], 14.6, 0x6a6470, 16); t.lathe(t.c, [(5., 0), (5., .5), (0, .5)], 14.6, GOLD, 16)
    t = wing(s, 22993.5, 29050, 9, 9, F); q = 11.                                  # the stair tower, one eave to a floor
    for k in range(4): d = 8.6 - .3 * k; g = t.square(0, 0, d); t.box(g, -1.5 if not k else q, q + 3.4, w); t.windows(g, q + .9, q + 2.6, 2., 1.2, 0x564c46, 'arch'); t._ring(d - .8, d - .8, d, d, t.c, q + 3., .8, 1.7, tile, 1., ridge); q += 3.6
    t._ring(.5, .5, 8., 8., t.c, q, 3., 1.8, tile, 1.2, ridge)
    for x, y, ww, d in ((22968.5, 29026, 18, 11), (22992, 29009.5, 14, 10)): t = wing(s, x, y, ww, d, F + 180); t.box(t.geom, 9., 14.4, w); t.windows(t.geom, 11.6, 13.4, 2., 1.6, 0x564c46, 'arch'); t.swallow(0, 0, ww, d, 14.4, 3., tile, ridge, w, 1.1, False, over=1.4)
