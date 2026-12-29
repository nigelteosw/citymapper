"""Dong Shan Temple."""
from ..catalogue import place_of_worship

GT = 0x4f7d62


@place_of_worship('w172136390', 0, 11.)
def dong_shan(s):
    for x in (-.66, .66): s.palace(x, 0, 2 * s.A * .3, 2 * s.D * .62, 4.2, GT, 0xc97f4a, 0xb14a3c, 2, 1.8, tip=1., run=1.5)
    s.palace(0, .1, 2 * s.A * .34, 2 * s.D * .66, 5.4, GT, 0xc97f4a, 0xb14a3c, 2, 2.4, tip=1.5, dragons=True)
