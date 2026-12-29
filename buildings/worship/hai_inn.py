"""Hai Inn Temple."""
import shapely
from ..catalogue import place_of_worship
from ..kit.temples import canopy, gateway, roofed, wing

RED = 0xa8433a
GRANITE = 0xb9b8b2


@place_of_worship('w547094074', 56)
def hai_inn(s):
    A, B, red, orange, white = 48., 56., 0x7d3b32, 0xc46a3a, 0xf0ece4
    t = wing(s, 16973.7, 39827.7, 33, 27, A); t.box(shapely.buffer(t.geom, -1.4), -1.5, 7.5, white); t.windows(shapely.buffer(t.geom, -1.4), 1, 5.6, 2.4, 1.6, 0x5a4a44, 'square', trim=0x8a4a3c); t.palace(0, 0, 29, 23, 6.6, red, 0xa86a50, white, 2, 2.8, RED, tip=1.)
    t = wing(s, 16952, 39811.8, 14, 35, A); t.box(t.geom, -1.5, 13.6, white, 0x7d9a78); [t.windows(t.geom, h, h + 1.9, 2., 1.3, 0x5f6a70, 'square', trim=0xb0603f) for h in (1, 4.4, 7.8, 11.)]; [t.box(shapely.buffer(t.geom, .3, join_style='mitre'), h, h + .5, 0xb0603f) for h in (3.4, 6.9, 10.3, 13.4)]
    [t.hip(t.square(0, v, 15, 5), 13.9, 2., red, .8, .6) for v in (-.86, .86)]; canopy(s, 16982.4, 39810.6, 20, 17, A, 6., 0xf4f4f0, 1.4); canopy(s, 17016, 39790.7, 34, 44, 70., 7., 0xf4f4f0, 3.4)
    roofed(s, 16980, 39779, 37, 12, B - 180, 8.8, orange, white, 3.6, 1., 0xd9a070); roofed(s, 16980, 39779, 11, 14, B - 180, 11., orange, white, 3.8, 1., 0xd9a070)
    t = wing(s, 16995, 39785, 24, 19, B); t.palace(0, 0, 21, 16, 6.4, orange, 0xd9a070, white, 2, 2.8, RED, tip=1.2, dragons=True); t = wing(s, 16993, 39768, 20, 14, B); t.box(t.geom, -1.5, 5.4, white, 0x8aa07c); gateway(s, 17003, 39797, B, orange, white, 14., 6.8)


@place_of_worship('w547094072', 90)
def hai_inn_pagoda(s): s.lathe(s.c, [(11.6, -1.5), (11.6, 1.), (0, 1.)], 0, GRANITE, 8); s.pagoda(0, 0, 8.6, 7, 4., 0xc8683a, 0xf0ece4, 0xe2b070, 8, .92, 6.)


@place_of_worship('w547094071', 90)
def hai_inn_bell(s): s.pagoda(0, 0, 5.2, 2, 4., 0x7d3b32, 0xf0ece4, 0xd9a070, 8, .72, 3.)
