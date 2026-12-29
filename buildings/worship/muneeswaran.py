"""Sri Muneeswaran Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

WHITEST = (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)
GOLDEN = (0xe0c25a, 0xd98a62, 0xe9d27a, 0xc99a3c, 0xefe2b8, 0xd07a5a)


@place_of_worship('w503819136', 41, 21.)
def muneeswaran(s): hindu(s, 0xdccfa8, 5.2, False); s.gopuram(.1, 1, 10., 7., 5.4, 20.5, 5, 0xa9a59b, WHITEST, dy=-3); s.vimana(-.1, -.35, 7., 5.2, 14., GOLDEN); s.vimana(-.6, -.45, 4.4, 5.2, 11., GOLDEN); s.vimana(.4, -.5, 4.4, 5.2, 11., GOLDEN)
