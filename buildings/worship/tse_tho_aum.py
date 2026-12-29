"""Tse Tho Aum Temple."""
from ..catalogue import place_of_worship
from ..kit.temples import canopy, gateway, roofed, wing

RED = 0xa8433a
GRANITE = 0xb9b8b2


@place_of_worship('w117041967', 23)
def tse_tho_aum(s):
    F, tile, wall = 23., 0x28605a, 0xeee2cc; t = wing(s, 28515.7, 38246.4, 27, 27, F); h = 0.                      # the columbarium tower: six floors, each under its own eave
    for k in range(6): w = 25 - 1.3 * k; b = t.square(0, 0, w); t.box(b, h - 1.5 * (k == 0), h + 3.9, 0xf0ece2); t.windows(b, h + 1., h + 2.9, 1.7, 1.2, 0x8a3e36, 'square'); t._ring(w - 1.6, w - 1.6, w, w, t.c, h + 3.5, .9, 1.9, tile, .7, RED); h += 3.9
    t._ring(.8, .8, 18.4, 18.4, t.c, h, 6., 2.2, tile, 1.2, RED); t.lathe(t.c, [(.9, -.4), (.5, .6), (1., 1.1), (.4, 1.8), (.7, 2.3), (.2, 3.4), (0, 4.6)], h + 6., 0xc4574a, 8)
    for x, y, w, d, hh, tier in ((28560, 38226.4, 26, 19, 6.6, 2), (28548, 38203.7, 28, 18, 6.4, 1)): t = wing(s, x, y, w, d, F); t.palace(0, 0, w - 3, d - 3, hh, tile, RED, wall, tier, 2.8, RED, tip=1.1, dragons=tier > 1)
    for x, y, d in ((28532, 38227, 43), (28579, 38206.6, 41)): roofed(s, x, y, d, 13, F + 90, 7.4, tile, wall, 4., .9, RED)
    gateway(s, 28577, 38246, F, tile, GRANITE, 15., 8., 0x5d6a74); canopy(s, 28567, 38240, 10, 7, F, 4.6, 0xf0ece6, .8, 0xc4574a)
