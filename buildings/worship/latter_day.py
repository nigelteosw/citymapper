"""The Church of Jesus Christ of Latter-day Saints."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, GLASS, WHITE


@place_of_worship('w372138417', 318, 25.)
def latter_day(s):
    b = 0xb3613f; g = s.fit(.3); s.box(g, -1, 10.5, b); s.windows(g, 1.4, 8, 1., 3., 0x4f6472, 'square')
    for h in (2., 7., 10.4): s.box(shapely.buffer(g, .15, join_style='mitre'), h, h + .7, WHITE, 0xc6c2b8)
    s.box(s.square(0, .8, 11, 6.4), -1, 14, b); s.box(s.square(0, .8, 11.5, 6.9), 13.4, 14.2, WHITE); s.face(0, .8, 0, 4.4, 12.6, 3.6, WHITE, 'arch', 3.3); s.face(0, .8, 0, 4.8, 12.2, 2.8, GLASS, 'arch', 3.4); s.box(s.square(0, 1, 6, 3), -1, 4., WHITE); s.face(0, 1, 0, 0, 3.4, 2.6, DARK, 'arch', 1.6); s.tower(0, .8, 4., [(16, 1.), (17.6, .74)], WHITE, ('spire', 7.6, WHITE), 4, None, None, base=14.)
