"""Foo Hai Ch'an Monastery."""
import numpy as np
from ..catalogue import place_of_worship
from ..kit.temples import steps, wing

GRANITE = 0xb9b8b2
BLACK = 0x43474a


@place_of_worship('w683687920', 127)
def foo_hai(s):
    F, w, timber = 127., 0xe6e3da, 0x4e463f; c = (34133., 33355.5)
    t = wing(s, *c, 27, 25, F); t.box(t.geom, -1.5, 3., 0x8b8f92, GRANITE); t.palace(0, 0, 23, 20, 9.6, BLACK, 0x5c6063, w, 2, 4., timber, tip=1.4, run=3.6, curl=1.5) ; steps(s, 34143.5, 33347.5, 11, F, 14, .42, 0xa3a5a4)
    for e in (-1, 1): q = wing(s, *c, 6.5, 6.5, F, dx=e * 11.5, dy=11.); q.box(q.geom, -1.5, 7.4, w); q.disc(0, 1, 5., 1.3, 0x5a5550, .15); q._ring(.6, .6, 6.5, 6.5, q.c, 7.4, 2.4, 1.3, BLACK, .8, 0x5c6063)
    t = wing(s, 34115, 33367.5, 24, 20, F); t.box(t.geom, -1.5, 13.5, w); [t.windows(t.geom, h, h + 2.1, 2.2, 1.4, 0x4a4f52, 'square', trim=timber) for h in (1, 4.6, 8.2)]; t.gable(0, 0, 24, 20, 13.5, 5., BLACK, w, 'y', 1.4)
    t = wing(s, 34104, 33376.5, 28, 18, F); t.box(t.geom, -1.5, 19., 0xd9dad6, 0xa9abaa); [t.windows(t.geom, h, h + 1.9, 2.2, 1.2, 0x4f585c, 'square') for h in (1, 4.6, 8.2, 11.8, 15.4)]; [t.box(t.square(0, v, 26, .5), 19., 21., 0xeeeeea) for v in np.linspace(-.9, .9, 7)]; t.box(t.square(.5, .3, 6, 5), 19., 22., 0xe6e6e2)


@place_of_worship('w683687923', 127)
def foo_hai_pagoda(s): s.pagoda(0, 0, 5.4, 5, 4.1, BLACK, 0xe6e3da, 0x5c6063, 8, .93, 5.)
