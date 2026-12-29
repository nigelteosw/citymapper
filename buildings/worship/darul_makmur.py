"""Masjid Darul Makmur."""
from ..catalogue import place_of_worship
from ..kit.site import GLASS


@place_of_worship('w173723549', 249, 15.)
def darul_makmur(s):
    c = 0x8d8a86; g = s.fit(.4); s.box(g, -1, 11.5, 0xb9a184, 0x9a9892); s.windows(g, 1, 4, 1.8, 1.8, GLASS, 'square'); f = s.square(0, 1, 2 * s.A * .74, 1., dy=-.9); s.box(f, 0, 14, 0x3f4044, 0x3f4044)
    for k in (-1, 0, 1):                                                           # three stepped lattice panels
        for i in range(-3, 4):
            for j in range(6 + 2 * (3 - abs(i))): s.face(0, 1, k * s.A * .5 + i * 1.1, 2.4 + j * .82, 3.1 + j * .82, .9, 0xd9d6cc, out=-.25, fine=4.)
    s.box(s.square(-.8, .7, 7, 7), -1, 14.6, 0xb9a184); s.face(-.8, .7, 0, 5, 13, 4, 0xd9b45c, 'square', .1, dy=3.5)
