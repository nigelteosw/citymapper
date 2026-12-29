"""Danish Seamen's Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w54131793', 208, 19.)
def danish_seamen(s):
    """The striped Victorian villa called Golden Bell, with a round corner tower."""
    b, w = 0xa15f4e, WHITE; g = s.fit(.4); s.box(g, -1, 9., w); s.hip(g, 9., 4., 0xad5442, .9, .5)
    for h in (1.2, 5.4): s.windows(g, h, h + 2.6, 1.3, 1.7, 0x9fb0b4, 'arch' if h > 5 else 'square')
    for k in range(7): s.box(shapely.buffer(g, .07, join_style='mitre'), .2 + 1.25 * k, .6 + 1.25 * k, b)
    s.box(s.square(.25, .92, 9., 5.), -1, 10., w); s.gable(.25, .92, 9., 5., 10., 2.6, 0xad5442, w, verge=w); s.face(.25, .92, 0, 0, 4., 4.4, DARK, 'arch', 2.6); s.face(.25, .92, 0, 5.6, 8.6, 6., 0x9fb0b4, 'square', 2.6); c = s.at(-.78, .8)
    for k in range(9): s.lathe(c, [(3.7, 0), (3.7, .75)], -1 + 1.45 * k, b, 20); s.lathe(c, [(3.7, .75), (3.7, 1.45)], -1 + 1.45 * k, w, 20)
    s.lathe(c, [(3.8, 0), (4.4, .4), (4.4, .9), (3.5, 1.), (3.5, 2.6), (3.7, 2.7), (3.2, 4.), (2., 5.3), (0, 6.)], 12., w, 20)
