"""Pasir Panjang Christ Church."""
from ..catalogue import place_of_worship
from ..kit.site import DARK, GLASS, WHITE


@place_of_worship('w256175089', 244)
def pasir_panjang_christ(s):
    r = 0xb14a4c; g = s.fit(.3); s.lit(g, -1, 14.5, r, 4); s.box(s.square(-.35, .9, 2 * s.A * .6, 4), 0, 10.4, WHITE); s.windows(s.square(-.35, .9, 2 * s.A * .6, 4.1), 1., 3., 8., .8, DARK, 'square'); s.windows(s.square(-.35, .9, 2 * s.A * .6, 4.1), 4.4, 6.4, 8., .8, DARK, 'square'); s.windows(s.square(-.35, .9, 2 * s.A * .6, 4.1), 7.8, 9.6, 8., .8, DARK, 'square')
    s.box(s.square(.6, .92, 2 * s.A * .42, 5), -1, 17.5, r); s.box(s.square(.6, .92, 2 * s.A * .44, 5.4), 17.2, 17.8, WHITE); s.face(.6, .92, -1., 9., 15.6, 2.8, WHITE, 'arch', 2.6); s.face(.6, .92, -1., 9.4, 15.1, 2., GLASS, 'arch', 2.7); s.face(.6, .92, -1., 2.4, 8., 2.8, WHITE, 'square', 2.6); s.face(.6, .92, -1., 2.8, 7.6, 2., GLASS, 'square', 2.7); s.cross(.6, .92, 12., 3., WHITE, .3, 2.4, 2.7)
