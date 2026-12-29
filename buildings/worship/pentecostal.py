"""Pentecostal Church of Singapore."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w271791477', 88)
def pentecostal(s):
    c = 0xe6dccb; g = s.fit(.3); s.lit(g, -1, 13.5, c, 3); s.box(shapely.buffer(g, .3, join_style='mitre'), 13., 13.7, 0xb06a5a, 0xb9b3a8); k = s.at(-.42, .84); s.lathe(k, [(4., -1), (4., 16.5), (0, 16.5)], 0, 0xc9b19c, 16); s.lathe(k, [(4.06, 0), (4.06, 7)], 7, 0x9aa7ab, 16); s.box(s.square(.2, 1, 2 * s.A * .7, 5., dy=-1), 3.6, 4.6, 0xb06a5a)
