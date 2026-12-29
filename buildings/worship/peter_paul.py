"""Church of Saints Peter and Paul."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, WHITE


@place_of_worship('w155986468', 311, 40.)
def peter_paul(s):
    b = nave(s, 14.5, 11.5, 6., 0x9ba3a8, WHITE, 7., d=2 * s.D - 5, glass=0x4d5a62); s.front_gable(0, .78, 16.5, 11.5, 7., WHITE, 1.1); s.disc(0, .8, 12.4, 2., DARK, .7); s.disc(0, .8, 12.4, .6, WHITE, .75)
    for x in (-.62, 0, .62): s.front_gable(x, 1, 6., 4.8, 3.6, WHITE, 1., dy=-.2); s.face(x, 1, 0, 0, 5.6, 2.9, DARK, 'lancet', .55, dy=-.2)
    s.pinnacles(s.square(0, -.05, 2 * s.A * .8, 2 * s.D * .84), 7, 4., WHITE, 6., 1.); s.tower(0, .74, 6.6, [(17.5, 1.), (22., .84)], WHITE, None, 4, WHITE, 'lancet', base=9.)
    for a in (-1, 1):
        for q in (-1, 1): s.lathe(s.at(0, .74, a * 2.9, q * 2.9), [(.5, 0), (.5, 2.4), (.8, 2.5), (0, 5.8)], 17.4, WHITE, 6, 12.)
    s.tower(0, .74, 5., [(26.5, 1.)], WHITE, ('octspire', 12.6, WHITE, 'cross'), 8, WHITE, 'lancet', base=22.)
