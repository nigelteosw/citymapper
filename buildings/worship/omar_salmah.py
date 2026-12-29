"""Masjid Omar Salmah."""
from ..catalogue import place_of_worship


@place_of_worship('w261413888', 132, 11.)
def omar_salmah(s): s.box(s.fit(1.), -1, 3.6, 0xd9cdb4); s.windows(s.fit(1.), .8, 3, 2.4, .8, 0x4a3f38, 'square'); s.hip(s.fit(1.), 3.6, 3.2, 0xc4c6c4, 1.6, .4); s.dome(.1, 0, 2., 6.6, 0xc6a03c, H=2.6, moon=False)
