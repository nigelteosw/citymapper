"""Masjid Sultan."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import GOLD, ONION


@place_of_worship('w155990076', 114, 43.)
def sultan(s):
    """1932, Indo-Saracenic: a two-storey hall behind battlements, a gold onion dome at each end over black bands, and four corner minarets."""
    c, b = 0xf0e9d8, 0xcfa27c; g = s.fit(.3); h = 14.5; s.box(g, -1, h, c, 0xd2cbb8); s.windows(g, 1., 6., 2.2, 1.6, 0x5a5246, 'arch', trim=b); s.windows(g, 8., 12.4, 1.7, 2.1, 0x5a5246, 'lancet', trim=b); s.parapet(g, h, c, 1., 1.8); s.pinnacles(g, h, 4.6, c, 7., 1.1)
    for z in (7., 13.8): s.box(shapely.buffer(g, .3, join_style='mitre'), z, z + .4, b, 0xd2cbb8)
    for y in (.8, -.8):
        s.box(s.square(0, y, 14.4), -1, 18.5, c); s.windows(s.square(0, y, 14.4), 9.5, 16.4, 1.8, 2., 0x5a5246, 'lancet', trim=b); s.parapet(s.square(0, y, 14.4), 18.5, c, .9, 1.6); k = s.at(0, y); s.lathe(k, [(6.1, 0), (6.1, 2.4)], 18.5, c, 24); s.lathe(k, [(6.15, 0), (6.15, 1.5)], 20.9, 0x3b332c, 24); s.dome(0, y, 7.2, 22.4, GOLD, H=12., n=28)
        for a in (-1, 1):
            for q in (-1, 1): p = s.at(0, y, a * 7., q * 7.); s.lathe(p, [(.9, -1), (.9, 23), (1.25, 23.2), (1.25, 23.8), (.8, 24)], 0, c, 8); s.lathe(p, [(x * 1.1, z * 2.) for x, z in ONION], 24, GOLD, 10)
    for x in (-.78, .78):
        for y in (-.74, .74): s.minaret(x, y, 3.4, 27, c, ('onion', 3.6, GOLD), 8, c, .82)
    s.lathe(s.at(0, 1), [(4.2, 0), (4., .8), (2.6, 2.), (0, 2.6)], 6., 0x7d8fa0, 16)
    for e in (-1, 1): s.box(s.square(0, 1, 1.2, 1.2, e * 3.4, 2.6), -1, 6, c)
