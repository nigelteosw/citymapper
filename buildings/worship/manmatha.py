"""Sri Manmatha Karuneshvarar (Sivan) Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu

WHITEST = (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)


@place_of_worship('w392809576', 257, 11.)
def manmatha(s): hindu(s, 0xe0b95c, 4.8, False); s.gopuram(-.1, 1, 8.4, 4.4, 4.6, 9., 1, 0xb58a62, (0xd0a27a, 0xc49470, 0xdcc0a0), dy=-1.5); s.vimana(-.4, -.4, 5., 4.8, 11., WHITEST); s.vimana(.4, -.4, 5., 4.8, 11., WHITEST)
