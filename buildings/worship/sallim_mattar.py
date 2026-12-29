"""Masjid Sallim Mattar."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('w474909151', 207, 31.)
def sallim_mattar(s): r, c = 0x9c4238, 0xefeae0; g = s.fit(.3); s.box(g, -1, 14.5, c); [s.windows(g, h, h + 2.4, 1.2, 1.8, 0x5b3a34, 'square') for h in (5, 8.6, 12.)]; s.box(s.square(.35, .54, 6.4, 2 * s.D * .5), 3, 16, r); s.face(.35, .54, 0, 8, 15, 2.6, WHITE, 'lancet', .1, dy=s.D * .5); s.dome(.15, -.2, 3.4, 14.5, 0x7f9a8c, 'round', 1.2, c, 3.); s.box(s.square(-.66, .3, 5.), -1, 17, 0x8d6452); s.minaret(-.66, .3, 3.8, 26, c, ('onion', 3., 0x7f9a8c), 4, 0x8d6452, .84); s.box(shapely.buffer(g, 1.4, join_style='mitre'), 3.4, 3.8, 0x3a3f3c)
