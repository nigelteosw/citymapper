"""Al Istiqamah Mosque."""
import shapely
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w159797006', 203, 24.)
def istiqamah(s):
    g = mosque(s, 0xdad8ce, 10., 2); s.box(shapely.buffer(g, .1, join_style='mitre'), 3.6, 6., 0x6fa89a)
    for x in (-.5, .1): s.front_gable(x, 1, 9., 10, 3., 0xdad8ce, 1., dy=-.6); s.face(x, 1, 0, 1., 10.6, 5.6, 0x8a8f94, 'lancet', .1); s.face(x, 1, 0, 1.2, 9.8, 4.4, 0x4f7a72, 'lancet', .2)
    s.hip(s.square(.55, -.1, 2 * s.A * .34, 2 * s.D * .8), 12.5, 5., 0xb95f45, 1., .6); s.box(s.square(.55, -.1, 2 * s.A * .34, 2 * s.D * .8), 9, 12.5, 0xdad8ce); s.minaret(-.88, .7, 3., 20, 0xdad8ce, ('pyramid', 3.4, 0xb95f45), 4, None, .84)
