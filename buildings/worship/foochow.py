"""Foochow Methodist Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, GLASS, WHITE


@place_of_worship('w241208738', 309, 24.)
def foochow(s):
    c, y = 0xeee9dc, 0xc9c04e; g = s.fit(.2); s.box(g, -1, 14., c); s.windows(g, 1.6, 6.4, 1.2, 2.2, GLASS, 'lancet', trim=y); s.windows(g, 8., 12.6, 1.2, 2.2, GLASS, 'lancet', trim=y); s.box(shapely.buffer(g, .35, join_style='mitre'), 13.4, 14., WHITE); s.gable(0, -.1, 2 * s.A - 1, 2 * s.D * .85, 14, 4.6, 0x5a6068, c)
    s.tower(-.62, .84, 5.6, [(14, 1.), (20., .95)], c, ('spire', 4., 0x5a6068, 'cross'), 4, WHITE, 'lancet', y); s.front_gable(.25, 1, 9., 14, 4.6, c, .7, dy=-.3); s.disc(.25, 1, 15.6, 1., y, .15); s.disc(.25, 1, 15.6, .7, DARK, .2)
