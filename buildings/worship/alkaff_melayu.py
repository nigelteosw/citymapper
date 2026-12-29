"""Alkaff Kampung Melayu Mosque."""
import shapely
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w62272679', 337, 26.)
def alkaff_melayu(s):
    g = mosque(s, 0xe6e2d6, 7.5); s.box(shapely.buffer(g, .3, join_style='mitre'), 7, 7.6, 0xb0705c); s.dome(-.2, 0, 7., 7.6, 0x6fa88c, 'round', 1.6, 0xe6e2d6, 5.4); p = s.at(.9, -.85); s.minaret(.9, -.85, 5.6, 19.5, 0xeae6da, ('dome', 2.4, 0x5f9f74), 16, 0xe6e2d6, .8)
