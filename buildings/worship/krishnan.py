"""Sri Krishnan Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

WHITEST = (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)


@place_of_worship('w48045887', 129, 13.)
def krishnan(s): hindu(s, 0xe2dccb, 5.6, False); s.gopuram(0, 1, 9.6, 4.6, 5.2, 11.5, 2, 0x6fa39c, (0x9fb4c4, 0xd9a08a, 0xe6d9a8, 0xe9e2d2), dy=-2); s.vimana(0, -.35, 6.6, 5.6, 13., WHITEST); s.figures(s.square(0, .9, 2 * s.A * .92, 1.), 5.6, step=1.4)
