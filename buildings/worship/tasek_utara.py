"""Tasek Utara Mosque."""
from ..catalogue import place_of_worship


@place_of_worship('w201275481', 317, 14.)
def tasek_utara(s): s.lit(s.rect(-.97, .97, -.97, .3), -1, 13, 0xeceae6, 4); b = s.rect(-.9, .9, .3, .95); s.box(b, -1, 3.4, 0xd6bfae); s.gable(0, .62, 2 * s.A * .92, 2 * s.D * .34, 3.4, 2.8, 0x4c443e, 0xd6bfae, verge=0x3f86c4); s.gable(.4, .3, 6.4, 5, 10.5, 2.6, 0x4c443e, 0xd9b84c, verge=0xeceae6)
