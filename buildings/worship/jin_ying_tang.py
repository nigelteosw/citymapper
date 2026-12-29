"""Jin Ying Tang Temple."""
from ..catalogue import place_of_worship


@place_of_worship('w169226618', 197, 13.)
def jin_ying_tang(s):
    k, w = 0x55585b, 0x6f6d68; s.box(s.fit(.5), -1, 5., w, 0x8a8984); s.windows(s.fit(.5), .6, 4.2, 2., 1., 0x8d3f36, 'square'); s.skirt(2 * s.A - 2, 2 * s.D - 2, s.at(0, 0), 5., 1.3, 2., k, .7, 0x8f8c86); s.box(s.square(0, -.1, 2 * s.A * .8, 2 * s.D * .66), 5, 8.6, w); s.windows(s.square(0, -.1, 2 * s.A * .8, 2 * s.D * .66), 5.8, 8., 1.8, 1.2, 0x8d3f36, 'square')
    for x in (-.62, .62): s.palace(x, -.05, 2 * s.A * .26, 2 * s.D * .5, 8.8, k, 0x8f8c86, w, 1, tip=.7, run=1.4)
    s.swallow(0, 0, 2 * s.A * .42, 2 * s.D * .5, 9., 2.6, k, 0xc99a5c, w, 1.4)
