"""Masjid Hajjah Rahimabi Kebun Limau."""
import shapely
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w448460532', 311, 33.)
def kebun_limau(s): c = 0xe6e2d6; g = mosque(s, c, 11., 0, win='arch', glass=0x5a5248, wide=2., gap=1.4); s.box(shapely.buffer(g, .2, join_style='mitre'), 5.4, 6., 0xa0564c, c); s.box(s.square(.6, -.3, 9, 14), -1, 13, 0xa0564c); s.dome(-.1, -.45, 5., 11, 0x3f9490, 'round', 1.4, c, 4.); s.minaret(-.12, .55, 4.2, 27.5, c, ('dome', 2.4, 0xb0565a), 16, 0xb0565a, .86)
