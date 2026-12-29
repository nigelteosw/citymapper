"""Tang Gah Beo Temple."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w539450199', 90, 11.)
def tang_gah_beo(s): s.box(s.fit(.4), -1, 6.6, 0xd98f55, 0xb9a48c); s.windows(s.fit(.4), 4.2, 6., 1.8, 1.2, DARK, 'square'); s.box(shapely.buffer(s.fit(.4), .1, join_style='mitre'), -1, 3.4, 0xc4b69c); s.swallow(0, .1, 2 * s.A * .5, 2 * s.D * .7, 6.8, 2.6, 0xbf6b45, 0xd9a860, 0xd98f55, 1.4); s.skirt(2 * s.A * .5, 2 * s.D - 1, s.at(0, 0), 3.3, 1., 1.6, 0xbf6b45, .4, 0xd9a860)
