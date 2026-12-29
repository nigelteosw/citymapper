"""Jin Long Si Temple."""
from ..catalogue import place_of_worship
from ..kit.site import CREAM


@place_of_worship('w453390441', 229, 15.)
def jin_long_si(s): s.box(s.fit(.5), -1, 5., CREAM, 0xc6bca6); s.windows(s.fit(.5), .8, 4., 1.6, 1.6, 0x8d5a48, 'square'); s.palace(0, 0, 2 * s.A * .8, 2 * s.D * .72, 7.4, 0xb98674, 0xd9c9b0, CREAM, 2, 2.8)
