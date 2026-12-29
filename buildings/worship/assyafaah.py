"""Assyafaah Mosque."""
from ..catalogue import place_of_worship


@place_of_worship('w203052305', 48, 30.)
def assyafaah(s): s.lit(s.fit(.4), -1, 15, 0xb4babc, 4); s.box(s.square(-.1, .1, 14, 12), -1, 21, 0x8d9498); s.lit(s.square(-.1, .1, 14.2, 12.2), 3, 20, 0xb9bec0, 5); s.box(s.square(.5, .55, 2 * s.A * .42, 9.), 9, 15.5, 0x9da5a8); s.box(s.square(.95, .72, 1.6, 2.4), -1, 29, 0x4c6a86); s.crescent(s.at(.95, .72, 0, 1.3), 24, 3., 0xd6d9da)
