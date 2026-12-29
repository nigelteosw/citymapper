"""Barker Road Methodist Church."""
from ..catalogue import place_of_worship
from ..kit.site import GLASS


@place_of_worship('w292420465', 269)
def barker_road(s):
    g = s.fit(.6); s.box(g, -1, 5.5, 0x8d6a58); s.windows(g, 1, 4.6, 2.4, 1.4, GLASS, 'square'); c = s.at(0, 0); R = min(s.A, s.D); s.lathe(c, [(R + .8, 0), (R * .62, 3.6), (R * .6, 4.6), (4., 9.), (0, 10.5)], 5.3, 0x7a5348, 16); s.cross(0, 0, 15.4, 7., 0x5b5f63, .35); s.box(s.square(.62, .62, 4.6), 3, 10, 0x8fc0b4, 0x6fa79a)
