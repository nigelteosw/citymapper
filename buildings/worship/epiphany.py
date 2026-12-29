"""Church of the Epiphany."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, WHITE


@place_of_worship('w260563910', 93, 11.)
def epiphany(s):
    nave(s, 2 * s.A - 1, 4.6, 5.4, 0xb9b3a6, WHITE, d=2 * s.D - 3, win='square', wide=1.4, gap=2.); s.front_gable(0, .92, 2 * s.A, 4.6, 5.8, WHITE, .6); s.cross(0, .92, 10.4, 2.6, WHITE, .3); s.box(s.square(0, 1, 9, 5., dy=.4), -1, 3.4, WHITE); s.gable(0, 1, 9, 5., 3.4, 2.4, 0xa8563f, WHITE, dy=.4, over=1.); s.face(0, 1, 0, 0, 3.4, 3.4, DARK, 'arch', 3.05)
