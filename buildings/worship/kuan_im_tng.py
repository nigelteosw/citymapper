"""Kuan Im Tng Temple."""
from ..catalogue import place_of_worship
from ..kit.site import GOLD


@place_of_worship('w189211485', 55, 14.)
def kuan_im_tng(s): s.lit(s.fit(.3), -1, 11, 0xe2d2ad, 3); s.palace(0, 1, 2 * s.A * .92, 9., 5.6, 0xbf6b45, GOLD, 0xb4443a, 2, 3., tip=1.2, run=1.3, dy=-4.3, dragons=True); s.swallow(0, -.3, 2 * s.A * .9, 12, 11, 2.6, 0xbf6b45, GOLD, 0xe2d2ad, 1.)
