"""Church of the True Light."""
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _quad
from ..kit.site import DARK, WHITE


@place_of_worship('w178436584', 305, 24.)
def true_light(s):
    c, r = 0xeee6d4, 0x8d463c; g = s.fit(.3); s.box(g, -1, 12.5, c)
    for h in (1., 5., 9.): s.windows(g, h, h + 2.4, 1.5, 1.6, DARK, 'lancet' if h == 9. else 'square')
    for h in (4., 8., 12.): s.box(shapely.buffer(g, .55, join_style='mitre'), h, h + .35, r, 0xc9b9a4)
    s.box(s.square(-.8, .75, 4.6), -1, 23., c); s.face(-.8, .75, 0, 4, 22, 1.7, 0x3f7a5c, out=.15, dy=2.3); k = s.at(-.8, .75, -2.4, 0); s.add(0x3f7a5c, _quad(s.P(k, 0, -.85, 4), s.P(k, 0, .85, 4), s.P(k, 0, .85, 22), s.P(k, 0, -.85, 22))); s.box(s.square(-.8, .75, 5.2), 22.6, 23.2, r)
    s.front_gable(.15, 1, 9, 12.5, 6., c, .7, [(1, 0), (.72, .35), (.62, .35), (0, 1)], dy=-.5); s.face(.15, 1, 0, 13.2, 16., 1.4, DARK, 'lancet', out=-.05); s.cross(.15, 1, 18.3, 2.2, WHITE, .2, dy=-.5)
