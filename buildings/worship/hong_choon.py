"""Venerable Hong Choon Memorial Hall."""
import numpy as np
from ..catalogue import place_of_worship


@place_of_worship('w117041966', 281, 33.)
def hong_choon(s):
    """The memorial hall: four floors of white galleries under one vast orange roof, with a long ridge and skirts on all sides."""
    o, w = 0xc27a45, 0xe6e3da; W, D = 2 * s.A, 2 * s.D; b = s.square(0, 0, W * .8, D * .76); s.box(b, -1.5, 15., 0xb8aea2)
    for k in range(4):
        h = 3.7 * k; g = s.square(0, 0, W * (.9 - .012 * k), D * (.88 - .012 * k)); s.box(g, h - (1.5 if not k else .2), h + 1.2, w); s.windows(b, h + 1.3, h + 3.2, 3.2, 1.6, 0x8a4038 if k > 1 else 0x55504c, 'square')
        for a, c in ((-1, 0), (1, 0), (0, 1), (0, -1)):
            for u in np.linspace(-.97, .97, 13 if c else 9): s.box(s.square(a * .87 or u * .87, c * .85 or u * .85, .8, .8), h, h + 3.7, w, fine=12.)
    s._ring(W * .72, D * .5, W * .94, D * .92, s.c, 14.8, 5.4, 2.4, o, 2., 0xd9a860); s.box(s.square(0, 0, W * .7, D * .48), 15., 20.4, w); s.swallow(0, 0, W * .72, D * .5, 20., 11.4, o, 0xd9b070, w, 1.2, False, over=1.2)
