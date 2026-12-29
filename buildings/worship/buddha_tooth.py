"""Buddha Tooth Relic Temple."""
from ..catalogue import place_of_worship
from ..kit.site import GOLD


@place_of_worship('w47298635', 118, 30.)
def buddha_tooth(s):
    """2007, Tang style: a gate hall on South Bridge Road and a five-storey main hall behind it, all red and white under dark tiles."""
    t, w, r = 0x4c5157, 0xeae5da, 0x9b3a34; W, D = 2 * s.A, 2 * s.D; s.box(s.fit(.5), -1, 6., w, 0x9b9b98); s.windows(s.fit(.5), .8, 5., 1.8, 1.1, r, 'square'); s.skirt(W - 3, D - 3, s.at(0, 0), 6., 1.5, 2.6, t, .8, 0x6b7076)
    s.palace(0, .68, W * .74, D * .2, 9.4, t, 0x6b7076, w, 2, 3.4, r, tip=.5, curl=.9)
    x = [(W * .84, D * .54), (W * .78, D * .5), (W * .7, D * .44)]; h = 6.; c = s.at(0, -.2)
    for k, (a, d) in enumerate(x):
        b = s.square(0, -.2, a, d); s.box(b, h - 1, h + 5., w, 0x9b9b98); s.windows(b, h + .8, h + 4., 1.7, .8, r, 'square'); s.box(s.square(0, -.2, a + .3, d + .3), h + 4., h + 4.5, r); s.skirt(a - 2, d - 2, c, h + 4.4, 1.6, 3.4, t, .9, 0x6b7076); h += 5.4
    for y in (-.62, .2): s.palace(0, y, W * .5, 9., 1.6 + h - 0., t, 0x6b7076, w, 1, 3., r, tip=.4, curl=.8)
    s.palace(0, -.2, W * .56, D * .24, h + 1.6, t, 0x6b7076, w, 1, 3.2, r, tip=.6, curl=1.); s.lathe(s.at(0, -.2), [(2., 0), (2., 1.6), (2.8, 1.8), (.5, 3.), (.4, 5.4), (0, 6.4)], h + 6., GOLD, 8)
