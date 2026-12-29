"""Masjid Al-Taqua."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w452284988', 58, 13.)
def al_taqua(s): mosque(s, 0xe9e0cc, 4.4); s.hip(s.fit(.5), 4.4, 4.4, 0xb4583f, 1.2, .45); s.tower(0, 0, 4., [(10.4, 1.)], 0xf0ebe0, ('pyramid', 2.4, 0xb95f45, 'moon'), 4, None, 'arch', base=6.)
