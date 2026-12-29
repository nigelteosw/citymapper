"""Masjid Jamiyah Ar-Rabitah."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import DARK


@place_of_worship('w255393930', 5, 24.)
def jamiyah(s): y = 0xdcae3c; s.box(s.fit(.4), -1, 6., 0xe4e2dc, 0xb9b6ac); s.windows(s.fit(.4), .8, 5, 2.4, 1.4, DARK, 'square'); s.box(shapely.buffer(s.fit(.4), 1., join_style='mitre'), 5.6, 6., 0x6d4a40); s.lit(s.square(.42, -.1, 2 * s.A * .46, 2 * s.D * .62), 5, 17, y, 3); k = s.at(-.18, .05); s.lathe(k, [(8.5, 5), (8.5, 15), (7., 15.4), (7., 18.5), (7.6, 18.7), (7.6, 19.4)], 0, y, 24); s.lathe(k, [(8.4, 0), (9.2, 1.6), (8.6, 3.4), (5., 5.), (0, 5.6)], 19.2, 0x5b8a8e, 24); [s.add(DARK, _beam((*(k + 7.1 * np.array([math.cos(a), math.sin(a)])), s.z + 16), (*(k + 7.1 * np.array([math.cos(a), math.sin(a)])), s.z + 18), 1.3), 8.) for a in np.arange(12) * math.pi / 6]; s.lathe(s.at(-.18, .62), [(5.4, 0), (0, 3.4)], 9, 0xeccb84, 8)
