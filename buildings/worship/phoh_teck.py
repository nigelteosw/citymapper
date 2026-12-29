"""Phoh Teck Siang Tng Temple."""
from ..catalogue import place_of_worship


@place_of_worship('w292271323', 202, 13.)
def phoh_teck(s): s.box(s.fit(.4), -1, 5.6, 0xe4e0d4, 0xc6c2b4); s.palace(0, -.25, 2 * s.A * .78, 2 * s.D * .46, 6.4, 0x3f7a5e, 0xeae6da, 0xe4e0d4, 2, 2.6, tip=1.2); s.swallow(0, .86, 2 * s.A * .5, 3., 6.2, 1.4, 0x3f7a5e, 0xeae6da, None, 1.); [s.swallow(x, .86, 2 * s.A * .2, 3., 4.4, 1.2, 0x3f7a5e, 0xeae6da, None, .8, False) for x in (-.76, .76)]
