"""Yusof Ishak Mosque."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w505212786', 267, 20.)
def yusof_ishak(s): c = 0x5d4538; g = s.fit(.4); s.lit(g, -1, 18, c, 4); f = s.square(.1, .8, 16, 2 * s.D * .3); s.box(f, 4, 19.5, 0xe2dac6); s.windows(f, 7, 17.5, 1.3, 1.7, 0x4a3a32, 'arch'); s.box(shapely.buffer(g, .4, join_style='mitre'), 17.4, 18.6, 0xe2dac6, 0xb9b3a4); s.windows(g, 1, 16.6, 1.8, 3.4, 0xd9cfba, 'arch')
