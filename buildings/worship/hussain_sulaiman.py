"""Masjid Hussain Sulaiman."""
from ..catalogue import place_of_worship


@place_of_worship('w743796829', 107, 13.)
def hussain_sulaiman(s): s.box(s.fit(.4), -1, 4.2, 0xeceae0); s.windows(s.fit(.4), 1, 3.2, 1.8, 1.4, 0x3f7a5c, 'square'); s.hip(s.fit(.4), 4.2, 3.2, 0xb9b45c, 1., .5); s.gable(-.1, -.4, 6, 6, 5.6, 2., 0xb9b45c, 0x7fae96); s.dome(-.1, -.4, 2.2, 7.6, 0xd0a03a, H=3.4)
