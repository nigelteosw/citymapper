"""Ahmad Ibrahim."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w262173423', 303, 21.)
def ahmad_ibrahim(s):
    c = 0xefeeea; g = s.fit(.4); s.box(g, -1, 5.4, 0xb9b8b2, c); s.windows(g, .4, 4.6, 2.6, .8, DARK, 'square'); s.parapet(g, 5.4, c, 1.4); s.box(s.square(0, -.1, 2 * s.A * .6, 2 * s.D * .6), 5, 8.6, c); s.windows(s.square(0, -.1, 2 * s.A * .6, 2 * s.D * .6), 6.4, 8.2, .5, .5, 0xb4b5b2, 'square'); t = s.square(0, .72, 5.4); s.box(t, -1, 15.5, c)
    for h in range(5, 15): s.windows(t, h, h + .6, .5, .45, 0xa9acaa, 'square', skip=1)
    s.dome(0, .72, 3., 15.5, 0x8fa4b8, H=5.)
