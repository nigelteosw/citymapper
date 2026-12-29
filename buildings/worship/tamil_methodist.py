"""Tamil Methodist Church (HKBP Singapore)."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import DARK, WHITE


@place_of_worship('w172596748', 309, 21.)
def tamil_methodist(s):
    c, r = 0xefece2, 0xb0483d; g = s.fit(.4); s.lit(g, -1, 11.5, c, 3); w = 2 * s.A * .92
    for dy, h, k, ww in ((-7, 21., 1., .5), (.4, 15.5, .96, .36)):                    # two pointed gables, one in front of the other, each cut by a pointed arch
        s.front_gable(0, 1, w * k, 6.5 if dy < 0 else 3.6, h - (6.5 if dy < 0 else 3.6), c, 1.2, dy=dy); s.face(0, 1, 0, 1.2 if dy > 0 else 9, h - 2.6, w * ww, 0x4b4246, 'lancet', .7, dy=dy); t = s.at(0, 1, 0, dy)
        for e in (-1, 1): s.add(r, _beam(s.P(t, e * w * k / 2, 0, 6.6 if dy < 0 else 3.7), s.P(t, 0, 0, h + .1), .4), 12.)
    s.gable(0, .1, w, 2 * s.D * .7, 6.5 + 5, 9.4, 0xb9b4aa, c); s.cross(0, 1, 11.4, 3.4, WHITE, .3, dy=1.2)
    for i in range(5): s.face(0, 1, (i - 2) * 3., 0, 2.8, 2.2, WHITE, 'arch', 1.05); s.face(0, 1, (i - 2) * 3., 0, 2.4, 1.6, DARK, 'arch', 1.15)
