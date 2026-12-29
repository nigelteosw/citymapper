"""Masjid An-Nur."""
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _quad
from ..kit.site import ONION
from ..kit.temples import wing


@place_of_worship('w194283783', 359)
def an_nur(s):
    sky, deep, w = 0x5fa3cf, 0x2f5f96, 0xe9eff2; g = s.fit(.3); s.box(g, -1.5, 14.4, w, 0x8497a6); [s.windows(g, h, h + 2., 2.2, 1.5, 0x41525e, 'arch') for h in (5.6, 9.2)]; s.windows(g, .8, 3.6, 2.6, 1.4, 0x41525e, 'square'); s.box(shapely.buffer(g, .35, join_style='mitre'), 13.4, 14.9, 0x7fb0cc, 0x8497a6)
    for x in (-1, 1): s.box(s.square(x * .83, .1, 2 * s.A * .15, 2 * s.D * .92), 3.8, 13.2, deep, 0x6f9a9c); s.windows(s.square(x * .83, .1, 2 * s.A * .15, 2 * s.D * .92), 4.4, 12.8, .5, .5, 0x4a7db0, 'square')
    t = wing(s, 21178, 46944.5, 6.4, 6.4, 359.); t.box(t.geom, -1.5, 49., sky)                                    # the 55 m minaret, blue with a white chequer fading out near its foot
    for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        for i in range(8):
            for j in range(22):
                if (i + j) % 2 and (j < 11 or (i * 7 + j * 5) % 11 > j - 11): q = (lambda u, h: t.P(t.c, u, b * 3.27, h)) if b else (lambda u, h: t.P(t.c, a * 3.27, u, h)); u, h = -3.2 + .8 * i, .4 + .95 * j; t.add(w, _quad(q(u, h), q(u + .8, h), q(u + .8, h + .95), q(u, h + .95)), 6.)
        if b: t.face(0, b, 0, 36., 45., .9, deep, 'square', .1, back=b < 0)
    t.lathe(t.c, [(3.7 * r, 6.4 * q) for r, q in ONION], 49., 0x3f8fc4, 20); t.crescent(t.c, 56., 2.4, 0x2f5f96); t = wing(s, 21138.5, 46940.5, 10, 10, 359.); t.box(t.geom, -1.5, 15.2, 0x7fb4d4); t.lathe(t.c, [(5.4 * r, 6.6 * q) for r, q in ONION], 15.2, 0x8cc4e4, 20); t.crescent(t.c, 22.4, 1.6, w)
