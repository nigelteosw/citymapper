"""Church of the Nativity of the Blessed Virgin Mary."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, WHITE


@place_of_worship('w452269197', 136, 38.)
def nativity(s):
    g = s.fit(.3); s.box(g, -1, 8.5, WHITE); s.windows(g, 2, 7.2, 1.5, 2.6, 0x55606a, 'lancet'); s.pinnacles(g, 8.5, 3.4, WHITE, 6.5, 1.); nave(s, 13.6, 10.5, 6.5, 0x6d747c, WHITE, d=2 * s.D - 2); c = s.at(0, -.3); s.gable(0, -.32, 13., 2 * s.A - 1.5, 9.5, 5.5, 0x6d747c, WHITE, 'x')
    s.tower(0, .86, 8.6, [(9.5, 1.), (17., .9), (24., .8)], WHITE, None, win=None, band=WHITE); s.disc(0, .86, 13.4, 1.4, DARK, dy=4.05); s.disc(0, .86, 13.4, 1.05, 0xd8d4c8, .24, dy=4.05)
    for u in (-1, 1): s.face(0, .86, u * 1.1, 18.6, 22.2, 1.3, DARK, 'lancet', dy=3.5); s.face(0, .86, u * 1.1, 18.6, 22.2, 1.3, DARK, 'lancet', dy=-3.5, back=True)
    for a in (-1, 1):
        for b in (-1, 1): s.lathe(s.at(0, .86, a * 3., b * 3.), [(.6, 0), (.6, 2.6), (.9, 2.7), (0, 6.)], 22.5, WHITE, 6, 12.)
    s.top(s.at(0, .86), 24., 6., 'octspire', 14., 0x7fa394, 'cross'); s.face(0, .86, 0, 0, 7., 3.6, DARK, 'lancet', dy=4.3)
