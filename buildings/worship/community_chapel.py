"""Christian Community Chapel."""
from ..catalogue import place_of_worship
from ..kit.site import GLASS, WHITE


@place_of_worship('w172481869', 208)
def community_chapel(s):
    c = 0xb7bfbb; g = s.fit(.3); s.box(g, -1, 13.5, c); s.windows(g, 9.4, 11.2, 1.5, 3., GLASS, 'square', trim=WHITE); s.windows(g, 5.4, 7.2, 1.5, 3., GLASS, 'square', trim=WHITE); s.windows(g, 1.4, 3.2, 1.5, 3., GLASS, 'square', trim=WHITE)
    s.face(0, 1, 0, 5.4, 12.6, 2 * s.A * .72, 0xc9cfcb); s.face(0, 1, 0, 4.6, 7.4, 2 * s.A * .7, GLASS, out=.25); s.box(s.square(0, 1, 2 * s.A * .8, 4., dy=1.6), 3.4, 4.2, WHITE); s.box(s.square(0, .9, 9., .6), 13.5, 17.5, 0xe9e7df); s.cross(0, .9, 14.2, 2.8, 0x7a4a42, .3, -2.6, .5)
