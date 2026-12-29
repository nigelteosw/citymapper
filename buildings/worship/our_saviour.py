"""Church of Our Saviour."""
from ..catalogue import place_of_worship

RED = 0xa8493d
ORANGE = 0xc4744a


@place_of_worship('w167954298', 221)
def our_saviour(s):
    g = s.fit(.3); s.box(g, -1, 9.5, 0xe9e9e6, 0xb7b8b8); w = 2 * s.A; s.box(s.square(-.1, .1, w * .8, 2 * s.D * .72), 9, 14, 0xf0f0ee); s.box(s.square(.82, .75, w * .16, 2 * s.D * .24), -1, 17.5, 0xf0f0ee, RED); s.box(s.square(0, 1, w * .7, 4., dy=1.4), 3.6, 4.1, 0x8a8f92); s.cross(.82, 1, 9., 5., ORANGE, .35, dy=.1)
