"""Hong San See Temple."""
from ..catalogue import place_of_worship


@place_of_worship('w172748988', 143, 13.)
def hong_san_see(s):
    c = 0xaaa89f; s.box(s.fit(.4), -1, 3.4, c, 0xa89a86); s.hall(0, .62, 2 * s.A * .8, 9., 5., 0x6d5e50, 0x93a08c, c, tip=2.2, dy=-1); s.hall(0, -.3, 2 * s.A * .6, 12, 6.2, 0x6d5e50, 0x93a08c, c, tip=2.4)
    for x in (-.84, .84): s.box(s.square(x, -.1, 4.4, 2 * s.D * .7), 0, 4.2, c); s.gable(x, -.1, 4.4, 2 * s.D * .7, 4.2, 1.5, 0x6d5e50, c, verge=0x93a08c)
