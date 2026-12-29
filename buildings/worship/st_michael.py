"""Church of St. Michael."""
from ..catalogue import place_of_worship
from ..kit.site import GLASS


@place_of_worship('w198100447', 222, 27.)
def st_michael(s):
    c = 0xd9c9b8; g = s.fit(.3); s.lit(g, -1, 11., c, 3); w = 2 * s.A - 2; s.box(s.square(0, -.05, w * .8, 2 * s.D * .86), 11, 13., c); s.gable(0, -.05, w * .8, 2 * s.D * .86, 13, 4.2, 0x6e6a6c, c, over=1.6, verge=0x6e6a6c); s.lathe(s.at(0, .94), [(0, 0), (5.6, 0), (5.6, 2.4), (0, 2.4)], 6.4, c, 20); s.face(0, .8, 0, 9.4, 15.4, 7., GLASS, 'square', .4)
    s.tower(.82, .86, 4.4, [(9, 1.), (14.5, .96), (20, .92)], c, ('spire', 5.6, 0x7b8790, 'cross'), 4, None, 'arch')
