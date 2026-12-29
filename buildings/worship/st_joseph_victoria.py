"""Saint Joseph Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import WHITE


@place_of_worship('w155986465', 129, 31.)
def st_joseph_victoria(s):
    g = s.fit(.3); s.box(g, -1, 9.5, WHITE); s.windows(g, 1.4, 4., 1.4, 2.4, 0x55606a, 'lancet'); s.windows(g, 5., 8.6, 1.4, 2.4, 0x55606a, 'lancet'); nave(s, 2 * s.A * .46, 12., 5.6, 0xa5553f, WHITE, d=2 * s.D - 8, y=-.04); s.gable(0, .32 - .8, 13, 2 * s.A - 1.5, 9.5, 5., 0xa5553f, WHITE, 'x'); s.pinnacles(g, 9.5, 3.2, WHITE, 7., .9)
    s.tower(0, .84, 7.6, [(14, 1.), (20., .92)], WHITE, None, 8, WHITE, 'lancet'); s.pinnacles(shapely.Point(s.at(0, .84)).buffer(3.4), 20, 3., WHITE, 2.8, .7); s.dome(0, .84, 2.8, 20., WHITE, 'round', 3.6, WHITE, 3.6, False, n=8); s.cross(0, .84, 27.4, 3.2)
    for x in (-.42, .42): s.tower(x, .88, 4.2, [(9, 1.), (15.4, .92)], WHITE, None, 8, WHITE, 'lancet'); s.pinnacles(shapely.Point(s.at(x, .88)).buffer(1.9), 15.4, 3., WHITE, 2.4, .6)
