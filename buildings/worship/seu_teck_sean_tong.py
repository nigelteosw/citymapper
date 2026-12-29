"""Toa Payoh Seu Teck Sean Tong."""
import numpy as np
from ..catalogue import place_of_worship
from ..kit.temples import canopy, gateway, roofed, steps, wing

GTILE = 0x2f5a4a
RIDGE = 0x8fa88c
RED = 0xa8433a
BLACK = 0x43474a


@place_of_worship('w169517713', 41)
def seu_teck_sean_tong(s):
    F, c, w, brick = 41., (30046., 35635.), 0xeceae4, 0x9c4c3e
    for e in (-1, 1): roofed(s, *c, 53, 9.5, F + 90 * e, 6., GTILE, w, 2.6, .5, dy=18.)
    roofed(s, *c, 44, 16, F, 8.4, GTILE, w, 4., .8, dy=-17.); t = wing(s, *c, 28, 24, F, dy=9.); t.palace(0, 0, 25, 20, 7., GTILE, RIDGE, w, 2, 3., RED, tip=1.); t = wing(s, *c, 44, 5, F, dy=23.); t.box(t.geom, -1.5, 4.6, brick); t.swallow(0, 0, 44, 5, 4.6, 1.6, GTILE, RIDGE, brick, .7, False)
    canopy(s, 30042.7, 35629.5, 20, 6.5, F, 8.6, 0xe9ecec)
    t = wing(s, 30032, 35594, 36, 26, F); t.box(t.geom, -1.5, 15.4, 0xf0eee8); [t.windows(t.geom, h, h + 1., 3.4, .5, 0x5d666a, 'square') for h in (3.4, 7., 10.6, 13.6)]      # the tall hall behind, white with grey fins under a green roof
    for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1)):
        for u in np.linspace(-.95, .95, 7): t.box(t.square(a + (u if not a else 0), b + (u if not b else 0), .7, .7), -1.5, 15.4, 0xc9cbca, fine=12.)
    t._ring(22, 13, 36, 26, t.c, 15.4, 2.6, 2.4, 0x38684c, 1., RIDGE); t.box(t.square(0, 0, 22, 13), 15.4, 18.2, 0xd8dcd6, 0x54666c)
    x, y = 30066., 35657.6; gateway(s, x, y, F, BLACK, RED, 16., 8.4, wall=0xc8a15a); steps(s, x + 1.3, y + 1.5, 18, F, 9, 1.1, brick)
