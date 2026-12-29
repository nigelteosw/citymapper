"""Living Hope Methodist Church."""
import math
import numpy as np
from ..catalogue import place_of_worship
from ..kit.shapes import _quad


@place_of_worship('w342632703', 0, 22.)
def living_hope(s):
    g = s.fit(.4); s.lit(g, -1, 14.5, 0xc9cdd2, 4); m = 0xc6cad0
    for e in (-1, 1):                                                              # two curved white blades open like a book towards the steps
        n = 12; p = [s.at(0, 1, e * (6. + 17 * math.sin(math.pi / 2 * i / n)), 3. - 9. * (1 - math.cos(math.pi / 2 * i / n))) for i in range(n + 1)]
        for i in range(n): h = lambda j: 21 - 7 * (j / n) ** 2; a, b = p[i], p[i + 1]; s.add(m, _quad((*a, s.z - 1), (*b, s.z - 1), (*b, s.z + h(i + 1)), (*a, s.z + h(i)))); u = b - a; o = np.array([u[1], -u[0]]) / np.hypot(*u) * .5; s.add(m, _quad((*(a - o), s.z - 1), (*(b - o), s.z - 1), (*(b - o), s.z + h(i + 1)), (*(a - o), s.z + h(i))) + _quad((*a, s.z + h(i)), (*b, s.z + h(i + 1)), (*(b - o), s.z + h(i + 1)), (*(a - o), s.z + h(i))))
    c = s.at(0, 1, 0, -2)
    for h, r in ((7.5, 8.), (11.5, 7.), (15.5, 6.4)): s.lathe(c, [(r - 1, -3.4), (r - 1, 0), (r, 0), (r, .5), (0, .5)], h, 0xe3e6e8, 24); s.lathe(c, [(r - .95, -2.6), (r - .95, -.6)], h, 0x4d7186, 24)
    for i in range(8): s.box(s.square(0, 1, 13 - i * .2, 1., dy=7 - i), -1, .4 + i * .4, 0xbda987)
    s.cross(0, 1, 16.4, 5., 0x5b5f63, .3)
