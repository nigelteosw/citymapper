"""Cathedral of the Good Shepherd."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('w155986466', 307, 34.)
def good_shepherd(s):
    c = 0xf0e8d6; g = s.fit(.3); s.box(g, -1, 8.6, c); s.windows(g, 1.6, 6.8, 1.9, 2.8, 0x5b6770, 'arch', trim=WHITE); s.box(shapely.buffer(g, .4, join_style='mitre'), 8., 8.7, WHITE); w = 17.5
    s.gable(0, 0, w, 2 * s.D - .6, 8.7, 4.6, 0xb0563f, c, verge=WHITE); s.gable(0, -.38, 14, 2 * s.A - .6, 8.7, 3.8, 0xb0563f, c, 'x', verge=WHITE); s.gable(0, .24, 7, 2 * s.A * .74, 8.7, 2., 0xb0563f, c, 'x', verge=WHITE); s.portico(0, 1, w - 1, 4.5, 8.7, WHITE, 6, dy=1.); s.gable(0, 1, w - .4, 4.4, 8.7, 4.4, 0xb0563f, c, verge=WHITE, dy=1.); s.cross(0, 1, 13., 2.2, dy=3.)
    s.tower(0, .66, 6.2, [(16.4, 1.)], WHITE, None, 4, WHITE); s.tower(0, .66, 5., [(20.6, 1.), (24.4, .82)], WHITE, ('octspire', 8.6, 0xd9d8d2, 'cross'), 8, WHITE, base=16.4)
