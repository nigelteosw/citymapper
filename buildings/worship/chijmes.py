"""CHIJMES Hall."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, WHITE


@place_of_worship('w97666818', 305, 36.)
def chijmes(s):
    w = 2 * s.A - 1.; g = s.fit(.3); s.box(g, -1, 7., WHITE); s.windows(g, 1.6, 6., 1.4, 2.4, 0x55606a, 'lancet'); s.hip(g, 7., 1., 0x7c8288, .3, .3); nave(s, w * .68, 13.5, 6., 0x7c8288, WHITE, d=2 * s.D * .8, y=.05, wide=1.3, gap=2.3); b = s.square(0, .05, w * .7, 2 * s.D * .8)
    s.pinnacles(b, 13.4, 3.6, WHITE, 5.5, 1.); s.pinnacles(g, 7, 2.6, WHITE, 5., .8); s.front_gable(0, .86, w * .72, 13.5, 7., WHITE, 1.)
    s.tower(0, .82, 6.4, [(10, 1.), (17.5, .92), (23., .82)], WHITE, None, win='lancet', band=WHITE)
    for a in (-1, 1):
        for b_ in (-1, 1): c = s.at(0, .82, a * 2.6, b_ * 2.6); s.lathe(c, [(.55, 0), (.55, 3.), (.8, 3.1), (0, 6.5)], 20.5, WHITE, 6, 12.)
    s.top(s.at(0, .82), 23., 5.4, 'octspire', 12.2, 0xc6c9ca, 'cross'); s.face(0, 1, 0, 0, 6., 3., DARK, 'lancet')
