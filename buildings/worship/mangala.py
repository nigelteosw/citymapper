"""Mangala Vihara Buddhist Temple."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import GOLD


@place_of_worship('w397219597', 185, 15.)
def mangala(s): s.lit(s.fit(.4), -1, 13, 0xefeee9, 4); s.swallow(0, 1, 9, 2., 6., 1.6, GOLD, GOLD, None, .6, False, dy=.8); [s.add(GOLD, _beam(s.P(s.at(0, 1), u, .8, -1), s.P(s.at(0, 1), u, .8, 6.), .8)) for u in (-3.8, 3.8)]; s.lathe(s.at(0, 0), [(3.4, 0), (3.2, 1.6), (2., 3.2), (.6, 4.2), (0, 7.)], 13, GOLD, 14)
