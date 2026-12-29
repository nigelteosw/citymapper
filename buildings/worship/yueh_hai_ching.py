"""Yueh Hai Ching Temple."""
from ..catalogue import place_of_worship

DT = 0x585c60


@place_of_worship('w171999290', 199)
def yueh_hai_ching(s):
    """Twin Teochew temples side by side, their ridges crowded with figures."""
    s.box(s.fit(.4), -1, .5, 0xaaa69b, 0x9b988f)
    for x in (-.5, .5):
        for y, d, h in ((.62, 7., 4.6), (-.5, 9.5, 5.4)): s.hall(x, y, s.A * .94, d, h, DT, 0xb59f86, 0xaaa69b, tip=1.2); s.figures(s.square(x, y, s.A * .8, .3), h + min(d * .32, 4.5) + .5, step=1.1, H=1.4)
