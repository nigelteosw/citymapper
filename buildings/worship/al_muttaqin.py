"""Masjid Al-Muttaqin."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w37355745', 172, 31.)
def al_muttaqin(s):
    c = 0xe9e4d8; g = mosque(s, c, 9., 2); s.box(s.square(-.45, .55, 2 * s.A * .46, 2 * s.D * .4), 5, 12.5, 0x57555a); t = s.square(-.45, .55, 2 * s.A * .461, 2 * s.D * .401); [s.windows(t, h, h + .5, .7, .5, 0x8f8c8a, 'square') for h in (6, 7.4, 8.8, 10.2, 11.4)]
    s.box(s.square(.3, .8, 6.4), -1, 23, c); s.face(.3, .8, 0, 6, 15, 2.6, 0x4a484d, out=.15, dy=3.2); s.face(.3, .8, 0, 18, 21, 2.2, 0x4a484d, out=.15, dy=3.2); s.dome(.3, .8, 3.9, 22.4, 0x6f6764, 'onion', H=7.); s.gable(.4, -.5, 16, 20, 9, 2.6, 0xa9b0b3, c)
