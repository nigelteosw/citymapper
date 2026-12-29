"""Masjid Darul Ghufran."""
from ..catalogue import place_of_worship


@place_of_worship('w454060533', 0, 30.)
def darul_ghufran(s): c = 0xd6dadd; s.lit(s.fit(.4), -1, 16, c, 4); s.box(s.square(-.1, .7, 12, 11), -1, 20, 0xe2e5e7); s.face(-.1, .7, 0, 5, 18, 4., 0xa8926c, 'lancet', .1, dy=5.5); [s.face(-.1, .7, u, 6, 17, 1.6, 0xa8926c, 'lancet', .1, dy=5.5) for u in (-4, 4)]; s.box(s.square(.5, .7, 7), -1, 26, c); s.dome(.5, .7, 3., 26, 0x4c86a4, 'round', 1., c, 3.); s.dome(-.1, -.2, 8, 16, 0xb9c4cc, 'round', 1.6, c, 5.)
