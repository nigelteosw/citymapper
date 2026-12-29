"""Masjid Abdul Hamid Kampung Pasiran."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w266390564', 221, 15.)
def kampung_pasiran(s): g = s.fit(1.4); v = 0x7fb8a6; s.box(g, -1, 8., 0x6a5148); s.windows(g, 1, 7, 2., .8, DARK, 'square'); s.hip(g, 8, 3., v, 1.4, .5); s.skirt(1, 1, s.at(0, 0), 3.5, .1, .1, v) ; s.tower(.1, .8, 5.4, [(9., 1.)], 0xe6dcc0, None, 8, None, 'square'); s.lathe(s.at(.1, .8), [(1.7, 0), (1.5, 5.), (2.2, 5.6), (2.2, 6.), (0, 6.)], 9., 0x7fb0ae, 8); s.box(shapely.buffer(g, 1., join_style='mitre'), 3.4, 3.7, v)
