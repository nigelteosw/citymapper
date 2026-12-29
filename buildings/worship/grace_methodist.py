"""Grace Methodist Church."""
from ..catalogue import place_of_worship


@place_of_worship('w172481791', 299)
def grace_methodist(s):
    g = s.fit(.3); s.lit(g, -1, 14, 0xeeedea, 4); s.box(s.square(-.62, .9, 11.5, 4.), -1, 17., 0xa3a09a); s.cross(-.62, .9, 2.6, 10.5, 0xd6d9da, 1., dy=2.4); s.box(s.square(.3, .1, 2 * s.A * .62, 2 * s.D * .7), 14, 16.6, 0x55585c)
    for i in range(5): s.face(.35, 1, (i - 2) * 2.6, .5, 8., 1.2, 0x9b4b43, out=.2)
