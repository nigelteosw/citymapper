"""Masjid Alkaff Upper Serangoon."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w445271591', 284, 30.)
def alkaff_serangoon(s): c, v = 0xe4e4da, 0x4f8f70; g = mosque(s, c, 6.4); s.gable(.05, .1, 14, 2 * s.D * .84, 7.4, 5., 0xb4604a, c, over=.9, verge=v); s.box(s.square(.05, .1, 14, 2 * s.D * .84), 0, 7.4, c); s.face(.05, .1, 0, 1.4, 8.6, 4.2, 0x7fae96, 'lancet', .1, dy=s.D * .84); s.minaret(-.72, .55, 4., 22, c, ('spire', 7.6, 0xe9e9e0), 12, v, .82)
