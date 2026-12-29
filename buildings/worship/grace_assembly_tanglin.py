"""Grace Assembly of God Singapore (Tanglin)."""
import math
from ..catalogue import place_of_worship
from ..kit.shapes import _quad


@place_of_worship('w180475175', 163, 25.)
def grace_assembly_tanglin(s):
    g = s.fit(.5); s.lit(g, -1, 15.5, 0xbcc4c8, 4); k = s.at(.1, .72); m = 0xb4bbc0; n = 10                       # a tall curved metal blade beside a glass bow and a cross
    for i in range(n):
        a, b = [(-1 + 25. * j / n, 3.4 * math.sin(math.pi * j / n)) for j in (i, i + 1)]
        for t in (-.4, .4): s.add(m, _quad(s.P(k, a[1] + t, -9, a[0]), s.P(k, a[1] + t, 6.5 - 5.5 * i / n, a[0]), s.P(k, b[1] + t, 6.5 - 5.5 * (i + 1) / n, b[0]), s.P(k, b[1] + t, -9, b[0])))
        s.add(m, _quad(s.P(k, a[1] - .4, 6.5 - 5.5 * i / n, a[0]), s.P(k, a[1] + .4, 6.5 - 5.5 * i / n, a[0]), s.P(k, b[1] + .4, 6.5 - 5.5 * (i + 1) / n, b[0]), s.P(k, b[1] - .4, 6.5 - 5.5 * (i + 1) / n, b[0])))
    s.lathe(s.at(-.4, .62), [(8.5, -1), (8.5, 17.), (0, 17)], 0, 0x7f9fa5, 20); s.cross(.1, .72, 0., 25., 0xe4e7e8, .5, -2., 6.6); s.box(s.square(.66, .5, 14, 18), 4., 17, 0xa8b0b5)
