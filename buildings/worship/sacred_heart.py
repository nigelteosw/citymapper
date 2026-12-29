"""Church of the Sacred Heart."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import GLASS


@place_of_worship('w172748913', 95, 32.)
def sacred_heart(s):
    c, t = 0xecefe8, 0x88b3a8; b = s.fit(.3); s.box(b, -1, 9.5, c); s.windows(b, 5.2, 8.4, 1.7, 2.4, GLASS, 'arch', trim=t); s.windows(b, 1., 3.8, 1.7, 2.4, GLASS, 'square', trim=t); s.box(shapely.buffer(b, .4, join_style='mitre'), 8.9, 9.6, t); w = 2 * s.A - .6; s.gable(0, 0, w, 2 * s.D - 1, 9.6, 3.8, 0xa5604a, c, verge=t)
    s.portico(0, 1, w * .62, 2.6, 9.6, c, 4, dy=.6); s.gable(0, 1, w, 3.2, 9.6, 3.8, 0xa5604a, c, verge=t, dy=.2); s.tower(0, .78, 5.8, [(15.5, 1.), (20., .86)], c, None, 4, t); s.tower(0, .78, 4.2, [(24.5, 1.), (26.6, .82)], c, None, 8, t, base=20.); s.dome(0, .78, 1.7, 26.6, c, 'round', H=2.6, moon=False, n=8); s.cross(0, .78, 29., 2.8)
